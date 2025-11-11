from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
SECRET_KEY = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production-12345')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    username: str
    avatar: str = ""
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    username: str
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class Video(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    thumbnail: str
    videoUrl: str
    views: int = 0
    likes: int = 0
    dislikes: int = 0
    uploadDate: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    duration: str
    channelName: str
    channelAvatar: str
    uploadedBy: Optional[str] = None

class VideoCreate(BaseModel):
    title: str
    description: str
    thumbnail: str
    videoUrl: str
    duration: str
    channelName: str
    channelAvatar: str

class UserInteraction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    userId: str
    videoId: str
    interactionType: str  # 'like' or 'dislike'
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# Helper functions
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    
    if isinstance(user['createdAt'], str):
        user['createdAt'] = datetime.fromisoformat(user['createdAt'])
    
    return User(**user)


# Auth Routes
@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    # Check if user already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create new user
    user_dict = {
        "id": str(uuid.uuid4()),
        "email": user_data.email,
        "username": user_data.username,
        "password": get_password_hash(user_data.password),
        "avatar": f"https://api.dicebear.com/7.x/avataaars/svg?seed={user_data.username}",
        "createdAt": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_dict)
    
    # Create access token
    access_token = create_access_token(data={"sub": user_dict["id"]})
    
    # Return user without password
    user_response = User(
        id=user_dict["id"],
        email=user_dict["email"],
        username=user_dict["username"],
        avatar=user_dict["avatar"],
        createdAt=datetime.fromisoformat(user_dict["createdAt"])
    )
    
    return Token(access_token=access_token, token_type="bearer", user=user_response)


@api_router.post("/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    # Find user
    user = await db.users.find_one({"email": user_data.email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Verify password
    if not verify_password(user_data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Create access token
    access_token = create_access_token(data={"sub": user["id"]})
    
    # Return user without password
    user_response = User(
        id=user["id"],
        email=user["email"],
        username=user["username"],
        avatar=user["avatar"],
        createdAt=datetime.fromisoformat(user["createdAt"]) if isinstance(user["createdAt"], str) else user["createdAt"]
    )
    
    return Token(access_token=access_token, token_type="bearer", user=user_response)


@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user


# Video Routes
@api_router.get("/")
async def root():
    return {"message": "VideoStream API"}


@api_router.get("/videos", response_model=List[Video])
async def get_videos(limit: int = 50, search: Optional[str] = None):
    """Get all videos or search videos by title/description"""
    query = {}
    if search:
        query = {
            "$or": [
                {"title": {"$regex": search, "$options": "i"}},
                {"description": {"$regex": search, "$options": "i"}},
                {"channelName": {"$regex": search, "$options": "i"}}
            ]
        }
    
    videos = await db.videos.find(query, {"_id": 0}).sort("uploadDate", -1).to_list(limit)
    
    for video in videos:
        if isinstance(video['uploadDate'], str):
            video['uploadDate'] = datetime.fromisoformat(video['uploadDate'])
    
    return videos


@api_router.get("/videos/{video_id}", response_model=Video)
async def get_video(video_id: str):
    """Get a single video by ID"""
    video = await db.videos.find_one({"id": video_id}, {"_id": 0})
    
    if not video:
        raise HTTPException(status_code=404, detail="Video not found")
    
    if isinstance(video['uploadDate'], str):
        video['uploadDate'] = datetime.fromisoformat(video['uploadDate'])
    
    return video


@api_router.post("/videos", response_model=Video)
async def create_video(input: VideoCreate, current_user: User = Depends(get_current_user)):
    """Create a new video (requires authentication)"""
    video_dict = input.model_dump()
    video_dict['uploadedBy'] = current_user.id
    video_obj = Video(**video_dict)
    
    doc = video_obj.model_dump()
    doc['uploadDate'] = doc['uploadDate'].isoformat()
    
    await db.videos.insert_one(doc)
    return video_obj


@api_router.put("/videos/{video_id}/view")
async def increment_view(video_id: str, current_user: User = Depends(get_current_user)):
    """Increment view count for a video (requires authentication)"""
    result = await db.videos.update_one(
        {"id": video_id},
        {"$inc": {"views": 1}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Video not found")
    
    return {"message": "View count incremented"}


@api_router.post("/videos/{video_id}/like")
async def like_video(video_id: str, current_user: User = Depends(get_current_user)):
    """Like a video (requires authentication)"""
    # Check if user already interacted with this video
    existing = await db.interactions.find_one({
        "userId": current_user.id,
        "videoId": video_id
    })
    
    if existing:
        if existing["interactionType"] == "like":
            # Remove like
            await db.interactions.delete_one({"id": existing["id"]})
            await db.videos.update_one({"id": video_id}, {"$inc": {"likes": -1}})
            return {"message": "Like removed", "action": "removed"}
        else:
            # Change from dislike to like
            await db.interactions.update_one(
                {"id": existing["id"]},
                {"$set": {"interactionType": "like", "timestamp": datetime.now(timezone.utc).isoformat()}}
            )
            await db.videos.update_one({"id": video_id}, {"$inc": {"likes": 1, "dislikes": -1}})
            return {"message": "Changed to like", "action": "changed"}
    else:
        # Add new like
        interaction = UserInteraction(
            userId=current_user.id,
            videoId=video_id,
            interactionType="like"
        )
        doc = interaction.model_dump()
        doc['timestamp'] = doc['timestamp'].isoformat()
        await db.interactions.insert_one(doc)
        await db.videos.update_one({"id": video_id}, {"$inc": {"likes": 1}})
        return {"message": "Video liked", "action": "added"}


@api_router.post("/videos/{video_id}/dislike")
async def dislike_video(video_id: str, current_user: User = Depends(get_current_user)):
    """Dislike a video (requires authentication)"""
    # Check if user already interacted with this video
    existing = await db.interactions.find_one({
        "userId": current_user.id,
        "videoId": video_id
    })
    
    if existing:
        if existing["interactionType"] == "dislike":
            # Remove dislike
            await db.interactions.delete_one({"id": existing["id"]})
            await db.videos.update_one({"id": video_id}, {"$inc": {"dislikes": -1}})
            return {"message": "Dislike removed", "action": "removed"}
        else:
            # Change from like to dislike
            await db.interactions.update_one(
                {"id": existing["id"]},
                {"$set": {"interactionType": "dislike", "timestamp": datetime.now(timezone.utc).isoformat()}}
            )
            await db.videos.update_one({"id": video_id}, {"$inc": {"dislikes": 1, "likes": -1}})
            return {"message": "Changed to dislike", "action": "changed"}
    else:
        # Add new dislike
        interaction = UserInteraction(
            userId=current_user.id,
            videoId=video_id,
            interactionType="dislike"
        )
        doc = interaction.model_dump()
        doc['timestamp'] = doc['timestamp'].isoformat()
        await db.interactions.insert_one(doc)
        await db.videos.update_one({"id": video_id}, {"$inc": {"dislikes": 1}})
        return {"message": "Video disliked", "action": "added"}


@api_router.get("/videos/{video_id}/interaction")
async def get_user_interaction(video_id: str, current_user: User = Depends(get_current_user)):
    """Get user's interaction with a video"""
    interaction = await db.interactions.find_one({
        "userId": current_user.id,
        "videoId": video_id
    }, {"_id": 0})
    
    if interaction:
        return {"interactionType": interaction["interactionType"]}
    return {"interactionType": None}


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()