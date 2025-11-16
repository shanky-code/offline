import secrets
from django.db import models
from model_utils.models import TimeStampedModel, UUIDModel


class Facility(UUIDModel, TimeStampedModel):
    """
    Represents a facility of operations.
    """

    name = models.CharField(max_length=128)

    class Meta:
        verbose_name_plural = "Facilities"

    def __str__(self):
        return self.name


def make_token():
    """
    Generates a random 64 character token.
    """
    return secrets.token_hex(32)


class Device(UUIDModel, TimeStampedModel):
    """
    A device in the facility.
    """

    facility = models.ForeignKey(Facility, on_delete=models.PROTECT, related_name="devices")

    name = models.CharField(max_length=128)
    token = models.CharField(max_length=64, default=make_token)

    is_active = models.BooleanField(default=True)
    last_active = models.DateTimeField(default=None, null=True, editable=False)

    def __str__(self):
        return self.name
