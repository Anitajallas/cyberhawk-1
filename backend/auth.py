# Authentication Logic (auth.py)
# Handles Password Hashing and JWT Token generation.

from passlib.context import CryptContext
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
import models

from pydantic import BaseModel
import os

# Secret Configuration
SECRET_KEY = os.getenv("SECRET_KEY", "super_secret_key")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440

# Password Hashing Setup
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Schema for Login Form
class UserLogin(BaseModel):
    email: str
    password: str

# Helper: Hash a password
def get_password_hash(password):
    return pwd_context.hash(password)

# Helper: Verify a password
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

# Helper: Create Access Token (JWT)
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=60)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

# Helper: Authenticate User from DB
def authenticate_user(db: Session, email: str, password: str):
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user:
        return False
    
    # Check password
    if not verify_password(password, user.hashed_password):
        return False
    return user

# Dependency: Get Current User from Token
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")

from database import get_db

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise credentials_exception
    return user

# --- RBAC ---
class RoleChecker:
    def __init__(self, allowed_roles):
        self.allowed_roles = allowed_roles

    def __call__(self, user: models.User = Depends(get_current_user)):
        # Default to 'ANALYST' if no role set
        user_role = (user.role or "ANALYST").upper()
        if user_role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, 
                detail="Operation not permitted for your security clearance level."
            )
        return user

# Role Constants
ROLE_ANALYST = "ANALYST"
ROLE_SENIOR_ANALYST = "SENIOR_ANALYST"
ROLE_ADMIN = "ADMIN"

# Shortcuts
require_senior = RoleChecker([ROLE_SENIOR_ANALYST, ROLE_ADMIN])
require_admin = RoleChecker([ROLE_ADMIN])

