"""
Email-verification tokens.

Stateless on purpose: `django.core.signing` signs the payload with
SECRET_KEY, so there is no token table to create, expire, or clean up.
The token is only ever valid for the email address it was issued for --
if a user changes their email before clicking the link, the old token
verifies the old address, not the account.
"""

from django.core import signing

SALT = "accounts.email-verification"
MAX_AGE_SECONDS = 60 * 60 * 24 * 3  # three days


def make_verification_token(user) -> str:
    return signing.dumps({"uid": user.pk, "email": user.email}, salt=SALT)


def read_verification_token(token: str) -> dict:
    """Raises signing.BadSignature / signing.SignatureExpired on failure --
    the caller decides how to present that to the visitor."""
    return signing.loads(token, salt=SALT, max_age=MAX_AGE_SECONDS)
