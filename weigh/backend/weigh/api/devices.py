from ninja import Router
from ninja import ModelSchema
from weigh.models.facility import Device, Facility
from weigh.security import device_auth
from weigh.types import Request

router = Router(auth=device_auth)


class FacilityOut(ModelSchema):
    class Meta:
        model = Facility
        fields = ("id", "name")


class DeviceOut(ModelSchema):
    facility: FacilityOut

    class Meta:
        model = Device
        exclude = ("token",)


@router.get(
    "/me/",
    operation_id="devices-me",
    response=DeviceOut,
)
def device_me(request: Request):
    """
    Returns the device definition from the auth context.
    """
    return request.auth
