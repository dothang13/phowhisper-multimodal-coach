import os
import uuid
from datetime import timedelta
from typing import Annotated, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request, Query, Response, UploadFile, File
from fastapi.responses import FileResponse
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from jose import JWTError, jwt

from app.core.database import get_db
from app.core.config import settings
from app.core.security import get_password_hash, verify_password, create_access_token
from app.models.user import User
from app.models.presentation import Presentation
from app.services.system_service import write_system_log
from app.schemas.auth import (
    UserCreate,
    UserResponse,
    UserProfileResponse,
    Token,
    TokenData,
    UserProfileUpdate,
    PasswordChangeRequest,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")

async def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    db: Annotated[AsyncSession, Depends(get_db)]
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Không thể xác thực thông tin đăng nhập",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
        token_data = TokenData(email=email)
    except JWTError:
        raise credentials_exception

    result = await db.execute(select(User).where(User.email == token_data.email))
    user = result.scalar_one_or_none()
    if user is None:
        raise credentials_exception
    return user

async def get_user_from_token_or_query(
    request: Request,
    token: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
) -> User:
    auth_header = request.headers.get("authorization", "")
    bearer_token = None
    if auth_header.lower().startswith("bearer "):
        bearer_token = auth_header[7:].strip()
    effective_token = bearer_token or token
    if not effective_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Không thể xác thực thông tin đăng nhập",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return await get_current_user(token=effective_token, db=db)

@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register_user(user_in: UserCreate, db: AsyncSession = Depends(get_db)):
    normalized_email = user_in.email.strip().lower()
    result = await db.execute(select(User).where(User.email == normalized_email))
    existing_user = result.scalar_one_or_none()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email này đã được sử dụng")

    name = user_in.full_name or normalized_email.split("@")[0]
    avatar_text = "".join([part[0].upper() for part in name.split() if part])[:2] or "US"

    new_user = User(
        email=normalized_email,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role="student",  # Luôn gán mặc định student khi tự đăng ký công khai
        avatar_text=avatar_text,
        is_active=True,
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    return new_user

@router.post("/login", response_model=Token)
async def login_user(
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    content_type = request.headers.get("content-type", "")
    email = None
    password = None

    if "application/json" in content_type:
        body = await request.json()
        email = body.get("email") or body.get("username")
        password = body.get("password")
    else:
        form = await request.form()
        email = form.get("username") or form.get("email")
        password = form.get("password")

    if not email or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng cung cấp đầy đủ email và mật khẩu",
        )

    normalized_email = str(email).strip().lower()
    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(str(password), user.hashed_password):
        await write_system_log(
            db=db,
            level="WARNING",
            service="Auth Service",
            message=f"Đăng nhập thất bại cho email {normalized_email}",
            status_code=401,
            endpoint="POST /api/v1/auth/login",
            ip=request.client.host if request.client else None,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email hoặc mật khẩu không chính xác",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        await write_system_log(
            db=db,
            level="WARNING",
            service="Auth Service",
            message=f"Chặn đăng nhập tài khoản bị khóa: {normalized_email}",
            status_code=403,
            endpoint="POST /api/v1/auth/login",
            ip=request.client.host if request.client else None,
            user_id=f"usr_{user.id}",
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản của bạn đã bị khóa hoặc tạm dừng hoạt động. Vui lòng liên hệ quản trị viên.",
        )

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        subject=user.email, expires_delta=access_token_expires
    )
    await write_system_log(
        db=db,
        level="INFO",
        service="Auth Service",
        message=f"Đăng nhập thành công: {user.email} ({user.role})",
        status_code=200,
        endpoint="POST /api/v1/auth/login",
        ip=request.client.host if request.client else None,
        user_id=f"usr_{user.id}",
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user,
    }

@router.get("/me", response_model=UserResponse)
async def get_my_profile(current_user: User = Depends(get_current_user)):
    return current_user

ALLOWED_AVATAR_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024  # 5MB

@router.patch("/me", response_model=UserProfileResponse)
async def update_my_profile(
    profile_in: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    email_changed = False

    if profile_in.full_name is not None:
        cleaned_name = profile_in.full_name.strip()
        if not cleaned_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Họ và tên không được để trống"
            )
        avatar_text = "".join([part[0].upper() for part in cleaned_name.split() if part])[:2] or "US"
        current_user.full_name = cleaned_name
        current_user.avatar_text = avatar_text

    if profile_in.email is not None:
        normalized_email = str(profile_in.email).strip().lower()
        if normalized_email != current_user.email:
            dup_res = await db.execute(select(User).where(User.email == normalized_email))
            if dup_res.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Địa chỉ email này đã được sử dụng bởi tài khoản khác"
                )
            current_user.email = normalized_email
            email_changed = True

    if profile_in.target_wpm is not None:
        if profile_in.target_wpm < 60 or profile_in.target_wpm > 260:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tốc độ nói mục tiêu phải nằm trong khoảng 60 đến 260 WPM"
            )
        current_user.target_wpm = int(profile_in.target_wpm)

    await db.commit()
    await db.refresh(current_user)

    new_token = None
    if email_changed:
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        new_token = create_access_token(subject=current_user.email, expires_delta=access_token_expires)

    return UserProfileResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        avatar_text=current_user.avatar_text,
        avatar_url=current_user.avatar_url,
        target_wpm=current_user.target_wpm,
        is_active=current_user.is_active,
        access_token=new_token,
        token_type="bearer" if new_token else None,
    )

@router.post("/me/avatar", response_model=UserResponse)
async def upload_my_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_AVATAR_EXTENSIONS:
        if file.content_type == "image/jpeg":
            ext = ".jpg"
        elif file.content_type == "image/png":
            ext = ".png"
        elif file.content_type == "image/webp":
            ext = ".webp"
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Định dạng ảnh không hỗ trợ. Chỉ chấp nhận JPG, PNG hoặc WebP."
            )

    contents = await file.read()
    if len(contents) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File ảnh trống")
    if len(contents) > MAX_AVATAR_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Kích thước ảnh đại diện tối đa 5MB"
        )

    avatars_dir = os.path.join(settings.UPLOAD_DIR, "avatars")
    os.makedirs(avatars_dir, exist_ok=True)

    # Xóa ảnh đại diện cũ nếu có
    if current_user.avatar_url:
        old_name = os.path.basename(current_user.avatar_url)
        old_path = os.path.join(avatars_dir, old_name)
        if os.path.exists(old_path):
            try:
                os.remove(old_path)
            except OSError:
                pass

    filename = f"usr_{current_user.id}_{uuid.uuid4().hex[:8]}{ext}"
    saved_path = os.path.join(avatars_dir, filename)
    with open(saved_path, "wb") as f:
        f.write(contents)

    current_user.avatar_url = f"{settings.API_V1_STR}/auth/avatars/{filename}"
    await db.commit()
    await db.refresh(current_user)
    return current_user

@router.get("/avatars/{filename}")
async def get_avatar_image(filename: str):
    safe_name = os.path.basename(filename)
    if safe_name != filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Tên tệp không hợp lệ")
    file_path = os.path.join(settings.UPLOAD_DIR, "avatars", safe_name)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Không tìm thấy ảnh đại diện")
    return FileResponse(file_path)

@router.post("/change-password")
async def change_my_password(
    payload: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu hiện tại không chính xác"
        )
    if len(payload.new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu mới phải có độ dài tối thiểu 8 ký tự"
        )
    current_user.hashed_password = get_password_hash(payload.new_password)
    await db.commit()
    return {"detail": "Đã cập nhật mật khẩu thành công"}

@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_account(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if current_user.role == "admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Không thể tự xóa tài khoản quản trị viên"
        )
    result = await db.execute(
        select(User)
        .options(selectinload(User.presentations).selectinload(Presentation.analysis_result))
        .where(User.id == current_user.id)
    )
    user_obj = result.scalar_one_or_none()
    if user_obj:
        for pres in user_obj.presentations:
            if pres.video_path and os.path.exists(pres.video_path):
                try:
                    os.remove(pres.video_path)
                except OSError:
                    pass
        await db.delete(user_obj)
        await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
