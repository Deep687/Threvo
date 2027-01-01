export function sameOriginJson(request: Request) {
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    return (
        !!origin &&
        URL.canParse(origin) &&
        new URL(origin).host === request.headers.get("host") &&
        (!site || site === "same-origin") &&
        request.headers.get("content-type")?.split(";")[0].trim() === "application/json"
    );
}
