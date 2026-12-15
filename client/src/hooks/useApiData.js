import { useState, useEffect } from "react";
import { api } from "../utils/api";

// Loads JSON from a GET route when a page shows, and again whenever the path
// changes (for example going from one category to another).
//
//   const { data, error, loading } = useApiData("/api/categories");
//
// data is null until the response arrives. error is the message to show if
// the request failed.
export function useApiData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // If the path changes (or the page closes) before the response arrives,
    // ignore the old response so it can't overwrite the new one.
    let ignore = false;

    setLoading(true);
    setError("");
    setData(null);

    api(path)
      .then((result) => {
        if (!ignore) setData(result);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [path]);

  return { data, error, loading };
}
