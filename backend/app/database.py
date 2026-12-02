
import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set in the .env file")

SQLALCHEMY_ECHO = (
    os.getenv("SQLALCHEMY_ECHO", "false").strip().lower()
    in {"1", "true", "yes", "on"}
)

# Optional SSL certificate path for production databases such as TiDB.
TIDB_CA_PATH = os.getenv("TIDB_CA_PATH")

connect_args = {}

if TIDB_CA_PATH:
    ca_path = Path(TIDB_CA_PATH)

    # Resolve relative paths from the backend directory.
    if not ca_path.is_absolute():
        ca_path = Path(__file__).resolve().parents[1] / ca_path

    if not ca_path.is_file():
        raise RuntimeError(f"TiDB CA certificate not found: {ca_path}")

    connect_args = {
        "ssl_ca": str(ca_path),
        "ssl_verify_cert": True,
        "ssl_verify_identity": True,
    }

engine = create_engine(
    DATABASE_URL,
    echo=SQLALCHEMY_ECHO,
    pool_pre_ping=True,
    pool_recycle=1800,
    connect_args=connect_args,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
