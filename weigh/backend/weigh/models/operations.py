from django.db import models
from model_utils.models import TimeStampedModel, UUIDModel
from weigh.models.facility import Device, Facility
from weigh.utils.vehicle import normalize_vehicle_number


class RegisteredVehicle(TimeStampedModel):
    """
    Represents a registered vehicle on the platform.
    """

    vehicle_number = models.CharField(max_length=32, unique=True)
    base_weight = models.DecimalField(decimal_places=2, max_digits=8)

    def save(self, *args, **kwargs):
        if self.vehicle_number:
            self.vehicle_number = normalize_vehicle_number(self.vehicle_number)

        return super().save(*args, **kwargs)

    def __str__(self):
        return self.vehicle_number


class Option(TimeStampedModel):
    """
    Represents an option for the driver at the facility.
    """

    class Type(models.TextChoices):
        Route = "route"
        Material = "material"
        Company = "company"

    facility = models.ForeignKey(Facility, on_delete=models.CASCADE, related_name="options")

    name = models.CharField(max_length=128, db_index=True)
    type = models.CharField(max_length=16, choices=Type)

    def __str__(self):
        return f"{self.name} {self.type}"


class Log(UUIDModel, TimeStampedModel):
    """
    Represents a transit log in the system.
    """

    device = models.ForeignKey(Device, on_delete=models.CASCADE, related_name="logs")

    vehicle_number = models.CharField(max_length=32)
    material = models.CharField(max_length=128, null=True, default=None)
    route = models.CharField(max_length=128, null=True, default=None)
    company = models.CharField(max_length=128, null=True, default=None, blank=True)

    weight_0 = models.DecimalField(decimal_places=2, max_digits=8)
    weight_1 = models.DecimalField(decimal_places=2, max_digits=8, null=True, default=None, blank=True)

    @property
    def created_ts(self):
        return int(self.created.timestamp())

    def save(self, *args, **kwargs):
        if self.vehicle_number:
            self.vehicle_number = normalize_vehicle_number(self.vehicle_number)

        return super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.vehicle_number}, {self.material}"
