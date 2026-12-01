from decouple import config

ENVIRONMENT = config("ENVIRONMENT", default=config("DJANGO_ENV", default="dev")).lower()

if ENVIRONMENT == "prod":
    from .prod import *  # noqa: F401, F403
elif ENVIRONMENT == "test":
    from .test import *  # noqa: F401, F403
else:
    from .dev import *  # noqa: F401, F403
