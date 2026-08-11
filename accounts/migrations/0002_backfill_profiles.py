from django.conf import settings
from django.db import migrations


def create_missing_profiles(apps, schema_editor):
    """
    accounts.signals only creates a Profile on User post_save, so any
    account that existed before this app was installed -- every staff user
    made with createsuperuser back when the project was Django-only -- has
    none. Every read path (Comment.author_name, Profile.contribution_counts,
    api.views.me, ...) assumes `user.profile` exists; this closes that gap
    for rows already in the database.
    """
    User = apps.get_model(*settings.AUTH_USER_MODEL.split("."))
    Profile = apps.get_model("accounts", "Profile")
    existing = set(Profile.objects.values_list("user_id", flat=True))
    Profile.objects.bulk_create(
        Profile(user_id=user_id) for user_id in User.objects.exclude(
            id__in=existing
        ).values_list("id", flat=True)
    )


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(create_missing_profiles, noop),
    ]
