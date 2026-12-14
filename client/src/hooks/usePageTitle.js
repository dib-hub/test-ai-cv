import { useEffect } from 'react';

const APP_NAME = 'AI CV Parser';

// Sets the browser tab title on every page:
//   usePageTitle('Upload CV') → "Upload CV · AI CV Parser"
//   usePageTitle()            → "AI CV Parser — ATS-ready CVs in minutes" (landing page)
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : `${APP_NAME} — ATS-ready CVs in minutes`;
  }, [title]);
}
