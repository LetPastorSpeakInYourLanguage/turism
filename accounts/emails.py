"""
Transactional email. One message type today -- verify-your-address --
sent through Django's own mail backend (console in dev, SMTP once
EMAIL_BACKEND/EMAIL_HOST_* are set) rather than a Node-side mailer,
since the account that owns registration is this Django app.
"""

import logging

from django.conf import settings
from django.core.mail import send_mail

from .tokens import make_verification_token

logger = logging.getLogger(__name__)


def send_verification_email(user, lang: str = "en") -> None:
    token = make_verification_token(user)
    link = f"{settings.SITE_ORIGIN}/{lang}/verify-email?token={token}"

    body = (
        "Hi,\n\n"
        "Confirm your email to finish setting up your East Shewa Tourism account:\n\n"
        f"{link}\n\n"
        "This link works for three days. If you didn't create this account, "
        "you can ignore this message.\n"
    )

    # A visitor can comment, upload photos, and suggest places before
    # verifying -- sign-in stays lightweight and non-blocking, per the
    # rest of the auth flow. So a mail-server hiccup here shouldn't fail
    # the registration that's already committed; log it and move on.
    try:
        send_mail(
            subject="Confirm your email — East Shewa Tourism",
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
    except Exception:
        logger.exception("Could not send verification email to %s", user.email)


def send_password_reset_email(user, link: str) -> None:
    body = (
        "Hi,\n\n"
        "Someone asked to reset the password on this East Shewa Tourism account. "
        "If that was you, choose a new one here:\n\n"
        f"{link}\n\n"
        "This link works once. If you didn't request this, you can ignore this "
        "message -- your password hasn't changed.\n"
    )
    try:
        send_mail(
            subject="Reset your password — East Shewa Tourism",
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
    except Exception:
        logger.exception("Could not send password reset email to %s", user.email)
