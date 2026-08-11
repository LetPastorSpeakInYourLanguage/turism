"""
Tourist accounts.

Deliberately a `Profile` alongside `auth.User` rather than a swapped
`AUTH_USER_MODEL`. Migrations for six apps already exist and
`core.TimeStampedModel` carries two FKs to the user model in every table --
swapping it now would be a delicate data migration across the whole schema
for no capability the profile can't provide.

Staff and tourists share one user table. `Profile` is what the public app
reads; staff simply never have their profile shown.
"""

from django.conf import settings
from django.db import models

from core.i18n_content import DEFAULT_LANG, LANGUAGES


def avatar_upload_to(instance, filename):
    return f"avatars/{instance.user_id}/{filename}"


class Profile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    display_name = models.CharField(
        max_length=80,
        blank=True,
        help_text="Shown on comments and contributions. Falls back to the username.",
    )
    home_town = models.CharField(max_length=120, blank=True)
    avatar = models.ImageField(upload_to=avatar_upload_to, blank=True, null=True)
    preferred_lang = models.CharField(
        max_length=10, choices=LANGUAGES, default=DEFAULT_LANG
    )
    bio = models.TextField(blank=True)
    email_verified = models.BooleanField(
        default=False,
        help_text="Set when the contributor clicks the link from their verification email.",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.name

    @property
    def name(self) -> str:
        return self.display_name or self.user.get_full_name() or self.user.username

    @property
    def initials(self) -> str:
        """Two letters for the avatar chip, from whichever name we have."""
        parts = [p for p in self.name.replace(".", " ").split() if p]
        if not parts:
            return "?"
        if len(parts) == 1:
            return parts[0][:2].upper()
        return (parts[0][0] + parts[-1][0]).upper()

    def contribution_counts(self) -> dict:
        """
        Live counts for the "My contributions" dashboard and the contributor
        chip shown to moderators. Cheap at this scale -- three indexed counts
        -- so it isn't denormalised until it needs to be.
        """
        from community.models import Comment, CommentStatus, Suggestion
        from core.models import ModerationStatus
        from tourism.models import SiteImage

        return {
            "photos": SiteImage.objects.filter(
                contributor=self.user, moderation_status=ModerationStatus.APPROVED
            ).count(),
            "comments": Comment.objects.filter(
                author=self.user, status=CommentStatus.VISIBLE
            ).count(),
            "suggestions": Suggestion.objects.filter(submitted_by=self.user).count(),
        }
