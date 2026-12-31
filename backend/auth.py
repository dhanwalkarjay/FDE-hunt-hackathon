import os
import secrets

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBasic, HTTPBasicCredentials

basic = HTTPBasic()


def require_login(c: HTTPBasicCredentials = Depends(basic)):
    user_ok = secrets.compare_digest(c.username.encode(), os.environ["APP_USERNAME"].encode())
    pass_ok = secrets.compare_digest(c.password.encode(), os.environ["APP_PASSWORD"].encode())
    if not (user_ok and pass_ok):
        raise HTTPException(401, "Wrong username or password")