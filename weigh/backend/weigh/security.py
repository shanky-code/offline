from django.utils import timezone
from ninja.security import HttpBearer
from weigh.models.facility import Device


class DeviceAuth(HttpBearer):
    """
    Authenticates a request with the device token.
    """

    def authenticate(self, request, token):
        device = Device.objects.filter(token=token).first()
        if device and device.is_active:
            device.last_active = timezone.now()
            device.save()

            return device


device_auth = DeviceAuth()
