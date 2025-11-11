import { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, Upload, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const HomePage = () => {
  const [videos, setVideos] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    thumbnail: '',
    videoUrl: '',
    duration: '',
    channelName: '',
    channelAvatar: ''
  });

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async (search = '') => {
    try {
      setLoading(true);
      const url = search ? `${API}/videos?search=${encodeURIComponent(search)}` : `${API}/videos`;
      const response = await axios.get(url);
      setVideos(response.data);
    } catch (error) {
      console.error('Error fetching videos:', error);
      toast.error('Failed to load videos');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchVideos(searchQuery);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    
    if (!formData.title || !formData.videoUrl || !formData.channelName) {
      toast.error('Please fill in required fields');
      return;
    }

    try {
      setUploading(true);
      const uploadData = {
        ...formData,
        thumbnail: formData.thumbnail || 'https://images.unsplash.com/photo-1616412875447-096e932d893c?w=400',
        channelAvatar: formData.channelAvatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + formData.channelName,
        duration: formData.duration || '10:00'
      };
      
      await axios.post(`${API}/videos`, uploadData);
      toast.success('Video uploaded successfully!');
      setUploadOpen(false);
      setFormData({
        title: '',
        description: '',
        thumbnail: '',
        videoUrl: '',
        duration: '',
        channelName: '',
        channelAvatar: ''
      });
      fetchVideos();
    } catch (error) {
      console.error('Error uploading video:', error);
      toast.error('Failed to upload video');
    } finally {
      setUploading(false);
    }
  };

  const formatViews = (views) => {
    if (views >= 1000000) {
      return (views / 1000000).toFixed(1) + 'M';
    } else if (views >= 1000) {
      return (views / 1000).toFixed(1) + 'K';
    }
    return views.toString();
  };

  const formatTimeAgo = (date) => {
    const now = new Date();
    const uploadDate = new Date(date);
    const diffInSeconds = Math.floor((now - uploadDate) / 1000);

    if (diffInSeconds < 60) return 'just now';
    if (diffInSeconds < 3600) return Math.floor(diffInSeconds / 60) + ' minutes ago';
    if (diffInSeconds < 86400) return Math.floor(diffInSeconds / 3600) + ' hours ago';
    if (diffInSeconds < 604800) return Math.floor(diffInSeconds / 86400) + ' days ago';
    if (diffInSeconds < 2592000) return Math.floor(diffInSeconds / 604800) + ' weeks ago';
    if (diffInSeconds < 31536000) return Math.floor(diffInSeconds / 2592000) + ' months ago';
    return Math.floor(diffInSeconds / 31536000) + ' years ago';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="sticky top-0 z-50 glass-effect border-b border-gray-200">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between gap-4">
            {/* Logo */}
            <div 
              className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
              onClick={() => {
                setSearchQuery('');
                fetchVideos();
              }}
              data-testid="logo-home-link"
            >
              <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-pink-600 rounded-xl flex items-center justify-center shadow-lg">
                <Play className="w-6 h-6 text-white" fill="white" />
              </div>
              <h1 className="text-2xl font-bold text-gradient hidden sm:block">VideoStream</h1>
            </div>

            {/* Search Bar */}
            <form onSubmit={handleSearch} className="flex-1 max-w-2xl" data-testid="search-form">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="Search videos..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-4 pr-12 py-6 rounded-full border-2 border-gray-200 focus:border-red-500 shadow-sm text-base"
                  data-testid="search-input"
                />
                <Button
                  type="submit"
                  size="sm"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-red-500 hover:bg-red-600 text-white px-4"
                  data-testid="search-button"
                >
                  <Search className="w-4 h-4" />
                </Button>
              </div>
            </form>

            {/* Upload Button */}
            <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
              <DialogTrigger asChild>
                <Button 
                  className="bg-red-500 hover:bg-red-600 text-white px-6 py-6 rounded-full shadow-lg hover:shadow-xl font-medium"
                  data-testid="upload-button"
                >
                  <Upload className="w-5 h-5 mr-2" />
                  <span className="hidden sm:inline">Upload</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[600px]" data-testid="upload-dialog">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-bold">Upload Video</DialogTitle>
                  <DialogDescription>
                    Add a new video to the platform. Fill in the details below.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleUpload}>
                  <div className="grid gap-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="title">Title *</Label>
                      <Input
                        id="title"
                        placeholder="Enter video title"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        required
                        data-testid="upload-title-input"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        placeholder="Enter video description"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        rows={3}
                        data-testid="upload-description-input"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="videoUrl">Video URL *</Label>
                      <Input
                        id="videoUrl"
                        type="url"
                        placeholder="https://example.com/video.mp4"
                        value={formData.videoUrl}
                        onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                        required
                        data-testid="upload-video-url-input"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="duration">Duration</Label>
                        <Input
                          id="duration"
                          placeholder="10:24"
                          value={formData.duration}
                          onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                          data-testid="upload-duration-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="channelName">Channel Name *</Label>
                        <Input
                          id="channelName"
                          placeholder="Your Channel"
                          value={formData.channelName}
                          onChange={(e) => setFormData({ ...formData, channelName: e.target.value })}
                          required
                          data-testid="upload-channel-input"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="thumbnail">Thumbnail URL</Label>
                      <Input
                        id="thumbnail"
                        type="url"
                        placeholder="https://example.com/thumbnail.jpg"
                        value={formData.thumbnail}
                        onChange={(e) => setFormData({ ...formData, thumbnail: e.target.value })}
                        data-testid="upload-thumbnail-input"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button 
                      type="submit" 
                      className="bg-red-500 hover:bg-red-600 w-full py-6 text-base font-medium"
                      disabled={uploading}
                      data-testid="upload-submit-button"
                    >
                      {uploading ? 'Uploading...' : 'Upload Video'}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" data-testid="video-grid-loading">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="space-y-3 loading">
                <div className="aspect-video bg-gray-300 rounded-xl"></div>
                <div className="h-4 bg-gray-300 rounded w-3/4"></div>
                <div className="h-3 bg-gray-300 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : videos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20" data-testid="no-videos-message">
            <div className="w-24 h-24 bg-gradient-to-br from-red-100 to-pink-100 rounded-full flex items-center justify-center mb-6">
              <Play className="w-12 h-12 text-red-500" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">No videos found</h2>
            <p className="text-gray-600 mb-6">Be the first to upload a video!</p>
            <Button 
              onClick={() => setUploadOpen(true)}
              className="bg-red-500 hover:bg-red-600 text-white px-8 py-6 rounded-full shadow-lg"
              data-testid="no-videos-upload-button"
            >
              <Upload className="w-5 h-5 mr-2" />
              Upload Video
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" data-testid="video-grid">
            {videos.map((video, index) => (
              <div
                key={video.id}
                className="video-card bg-white rounded-xl overflow-hidden shadow-md cursor-pointer fade-in"
                onClick={() => navigate(`/video/${video.id}`)}
                style={{ animationDelay: `${index * 0.05}s` }}
                data-testid={`video-card-${video.id}`}
              >
                <div className="relative aspect-video bg-gray-200 overflow-hidden">
                  <img
                    src={video.thumbnail}
                    alt={video.title}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.src = 'https://images.unsplash.com/photo-1616412875447-096e932d893c?w=400';
                    }}
                  />
                  <div className="absolute bottom-2 right-2 bg-black bg-opacity-80 text-white text-xs px-2 py-1 rounded font-medium">
                    {video.duration}
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex gap-3">
                    <img
                      src={video.channelAvatar}
                      alt={video.channelName}
                      className="w-9 h-9 rounded-full flex-shrink-0"
                      onError={(e) => {
                        e.target.src = 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + video.channelName;
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 text-sm line-clamp-2 mb-1 leading-snug">
                        {video.title}
                      </h3>
                      <p className="text-xs text-gray-600 mb-1">{video.channelName}</p>
                      <p className="text-xs text-gray-500">
                        {formatViews(video.views)} views • {formatTimeAgo(video.uploadDate)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default HomePage;