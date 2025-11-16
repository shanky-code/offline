from django.contrib.contenttypes.models import ContentType
from django.db.models.signals import post_delete
from django.dispatch import receiver
from weigh.models.facility import Facility, Device
from weigh.models.operations import Log, Option, RegisteredVehicle
from weigh.models.sync import Deletion
from weigh.models.users import User


__all__ = [
    "Deletion",
    "Device",
    "Log",
    "Facility",
    "Option",
    "RegisteredVehicle",
    "User",
]


@receiver(post_delete, sender=None)
def mark_deleted(sender, instance, **kwargs):
    if sender in (Log, Option, RegisteredVehicle):
        Deletion.objects.create(
            key=str(instance.pk),
            table=ContentType.objects.get_for_model(sender),
        )
