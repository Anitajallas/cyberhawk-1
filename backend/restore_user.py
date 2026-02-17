from database import SessionLocal
from models import User
from auth import get_password_hash

def restore():
    db = SessionLocal()
    email = "anitajallas+24@gmail.com"
    password = "Jallas@1234"

    try:
        user = db.query(User).filter(User.email == email).first()
        if user:
            print(f"User {email} exists. Updating password...")
            user.hashed_password = get_password_hash(password)
        else:
            print(f"Creating user {email}...")
            user = User(email=email, hashed_password=get_password_hash(password), role="admin")
            db.add(user)

        db.commit()
        print("User credentials restored successfully.")
    except Exception as e:
        print(f"Error restoring user: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    restore()
