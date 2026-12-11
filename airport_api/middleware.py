from airport import pages

PROBES = {
    "/health/": pages.health,
    "/ready/": pages.ready,
}


class HealthCheckMiddleware:
    """Answer health probes before the Host header is validated.

    Kubernetes and Docker probe the pod by IP address, which is not (and
    should not be) in ALLOWED_HOSTS. Must be the first middleware. Also
    drops the body of HEAD responses (uptime monitors, `curl -I`): Django
    leaves it to the server, and gunicorn logs a warning for each one.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        probe = PROBES.get(request.path_info)
        if probe is not None and request.method in ("GET", "HEAD"):
            response = probe(request)
        else:
            response = self.get_response(request)
        if request.method == "HEAD" and not response.streaming:
            response.content = b""
        return response
