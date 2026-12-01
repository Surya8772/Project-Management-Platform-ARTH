export function formatDate(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const STATUS_OPTIONS = ["Todo", "In Progress", "Completed"];
export const PRIORITY_OPTIONS = ["Low", "Medium", "High"];

export const STATUS_DOT_COLOR = {
  Todo: "bg-[#737373]",
  "In Progress": "bg-[#2563eb]",
  Completed: "bg-[#16a34a]",
};

export const PRIORITY_TEXT_COLOR = {
  Low: "text-[#737373]",
  Medium: "text-[#525252]",
  High: "text-[#dc2626]",
};

/**
 * Extract a clean, user-friendly error message from an Axios error payload.
 */
export function extractApiError(error, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback;
  if (!error.response) {
    return "Network error. Unable to reach the server.";
  }

  const data = error.response.data;
  if (!data) return fallback;

  if (data.errors && typeof data.errors === "object") {
    const messages = [];
    for (const [field, val] of Object.entries(data.errors)) {
      if (Array.isArray(val)) {
        messages.push(`${field}: ${val.join(" ")}`);
      } else if (typeof val === "string") {
        messages.push(`${field}: ${val}`);
      }
    }
    if (messages.length > 0) {
      return messages.join(" · ");
    }
  }

  if (typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }

  return fallback;
}
