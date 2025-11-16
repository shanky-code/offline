from django.db import models
from django.contrib.contenttypes.models import ContentType
from model_utils.models import TimeStampedModel


class Deletion(TimeStampedModel):
    """
    Represents a deletion of an item on the platform. This exists to work
    around the requirement of soft deletions for syncing with rxdb.
    """

    key = models.CharField(max_length=36)
    table = models.ForeignKey(ContentType, on_delete=models.CASCADE, related_name="deletions")
