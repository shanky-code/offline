from django.http.request import HttpRequest

from weigh.models.users import User
from weigh.models.facility import Device


class Request(HttpRequest):
    """
    The type that can be used to type hint the request variable in ninja
    api routes.

    You risk creating a circular dependency error if you import this from
    anywhere other than the api routes.
    """

    user: User | None
    auth: Device | None
