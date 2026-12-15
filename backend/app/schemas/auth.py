from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Optional

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: Optional[str] = None
    role: Optional[str] = "student"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: Optional[str] = None
    role: str = "student"
    avatar_text: Optional[str] = None
    avatar_url: Optional[str] = None
    target_wpm: Optional[int] = 145
    is_active: bool

    model_config = ConfigDict(from_attributes=True)

class UserProfileResponse(UserResponse):
    access_token: Optional[str] = None
    token_type: Optional[str] = None

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Optional[UserResponse] = None

class TokenData(BaseModel):
    email: Optional[str] = None

class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    target_wpm: Optional[int] = None

class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str
