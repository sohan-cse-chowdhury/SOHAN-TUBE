import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ThumbsUp, ArrowLeft, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const VideoPlayerPage = () => {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const [video, setVideo] = useState(null);
  const [relatedVideos, setRelatedVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    if (videoId) {
      fetchVideo();
      fetchRelatedVideos();
    }
  }, [videoId]);

  const fetchVideo = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/videos/${videoId}`);
      setVideo(response.data);
      // Increment view count
      await axios.put(`${API}/videos/${videoId}/view`);
    } catch (error) {
      console.error('Error fetching video:', error);
      toast.error('Failed to load video');
    } finally {
      setLoading(false);
    }
  };

  const fetchRelatedVideos = async () => {
    try {
      const response = await axios.get(`${API}/videos?limit=12`);
      setRelatedVideos(response.data.filter(v => v.id !== videoId));
    } catch (error) {
      console.error('Error fetching related videos:', error);
    }
  };

  const handleLike = async () => {
    if (liked) return;
    
    try {
      await axios.put(`${API}/videos/${videoId}/like`);
      setVideo(prev => ({ ...prev, likes: prev.likes + 1 }));
      setLiked(true);
      toast.success('Video liked!');
    } catch (error) {
      console.error('Error liking video:', error);
      toast.error('Failed to like video');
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

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100" data-testid="video-player-loading">
        <div className="max-w-[1800px] mx-auto px-4 py-6">
          <div className="aspect-video bg-gray-300 rounded-xl loading mb-6"></div>
          <div className="space-y-4">
            <div className="h-8 bg-gray-300 rounded w-3/4 loading"></div>
            <div className="h-4 bg-gray-300 rounded w-1/2 loading"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!video) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center" data-testid="video-not-found">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Video not found</h2>
          <Button onClick={() => navigate('/')} className="bg-red-500 hover:bg-red-600">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Go Back Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="sticky top-0 z-50 glass-effect border-b border-gray-200">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/')}
              className="hover:bg-gray-100 rounded-full"
              data-testid="back-button"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')} data-testid="logo-link">
              <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-pink-600 rounded-xl flex items-center justify-center shadow-lg">
                <Play className="w-6 h-6 text-white" fill="white" />
              </div>
              <h1 className="text-2xl font-bold text-gradient hidden sm:block">VideoStream</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Video Section */}
          <div className="lg:col-span-2 space-y-4">
            {/* Video Player */}
            <div className="bg-black rounded-xl overflow-hidden shadow-2xl aspect-video" data-testid="video-player">
              <video
                className="w-full h-full"
                controls
                autoPlay
                src={video.videoUrl}
                poster={video.thumbnail}
              >
                Your browser does not support the video tag.
              </video>
            </div>

            {/* Video Info */}
            <div className="bg-white rounded-xl p-6 shadow-md" data-testid="video-info">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">{video.title}</h1>
              
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-4">
                  <img
                    src={video.channelAvatar}
                    alt={video.channelName}
                    className="w-12 h-12 rounded-full"
                    onError={(e) => {
                      e.target.src = 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + video.channelName;
                    }}
                  />
                  <div>
                    <p className="font-semibold text-gray-900">{video.channelName}</p>
                    <p className="text-sm text-gray-500">
                      {formatViews(video.views)} views • {formatTimeAgo(video.uploadDate)}
                    </p>
                  </div>
                </div>

                <Button
                  onClick={handleLike}
                  className={`rounded-full px-6 py-5 font-medium ${
                    liked 
                      ? 'bg-red-500 text-white hover:bg-red-600' 
                      : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                  }`}
                  data-testid="like-button"
                >
                  <ThumbsUp className={`w-5 h-5 mr-2 ${liked ? 'fill-white' : ''}`} />
                  {formatViews(video.likes)}
                </Button>
              </div>

              <Separator className="my-4" />

              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-gray-700 whitespace-pre-wrap">{video.description || 'No description available.'}</p>
              </div>
            </div>
          </div>

          {/* Related Videos Sidebar */}
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Related Videos</h2>
            <div className="space-y-3" data-testid="related-videos">
              {relatedVideos.map((relVideo) => (
                <div
                  key={relVideo.id}
                  className="bg-white rounded-lg overflow-hidden shadow-sm hover:shadow-md cursor-pointer flex gap-3 p-2"
                  onClick={() => navigate(`/video/${relVideo.id}`)}
                  data-testid={`related-video-${relVideo.id}`}
                >
                  <div className="relative w-40 aspect-video bg-gray-200 rounded overflow-hidden flex-shrink-0">
                    <img
                      src={relVideo.thumbnail}
                      alt={relVideo.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.src = 'https://images.unsplash.com/photo-1616412875447-096e932d893c?w=200';
                      }}
                    />
                    <div className="absolute bottom-1 right-1 bg-black bg-opacity-80 text-white text-xs px-1.5 py-0.5 rounded font-medium">
                      {relVideo.duration}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm text-gray-900 line-clamp-2 mb-1">
                      {relVideo.title}
                    </h3>
                    <p className="text-xs text-gray-600 mb-1">{relVideo.channelName}</p>
                    <p className="text-xs text-gray-500">
                      {formatViews(relVideo.views)} views
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default VideoPlayerPage;