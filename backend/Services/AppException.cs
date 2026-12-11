namespace StudentFeeDueLedger.Services;

public class AppException : Exception
{
    public int StatusCode { get; }
    public Dictionary<string, string[]>? Errors { get; }

    public AppException(int statusCode, string message, Dictionary<string, string[]>? errors = null)
        : base(message)
    {
        StatusCode = statusCode;
        Errors = errors;
    }

    public static AppException BadRequest(string message, Dictionary<string, string[]>? errors = null) =>
        new(StatusCodes.Status400BadRequest, message, errors);

    public static AppException NotFound(string message) =>
        new(StatusCodes.Status404NotFound, message);

    public static AppException Conflict(string message) =>
        new(StatusCodes.Status409Conflict, message);

    public static AppException Unprocessable(string message) =>
        new(StatusCodes.Status422UnprocessableEntity, message);
}
