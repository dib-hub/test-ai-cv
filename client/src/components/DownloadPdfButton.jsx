// "Download PDF" = the browser's own print dialog (choose "Save as PDF").
// Browsers use the page title as the PDF's file name, so we set a good title
// just before printing and put the old one back afterwards.
export default function DownloadPdfButton({ fileName }) {
  function handleClick() {
    const oldTitle = document.title;
    document.title = fileName;

    let restored = false;
    function restoreTitle() {
      if (restored) return;
      restored = true;
      document.title = oldTitle;
      window.removeEventListener('afterprint', restoreTitle);
    }

    window.addEventListener('afterprint', restoreTitle);
    window.print();
    // Fallback for browsers that don't fire `afterprint`. print() usually blocks until
    // the dialog closes, so this runs after it anyway.
    setTimeout(restoreTitle, 1000);
  }

  return (
    <button type="button" className="btn btn--primary" onClick={handleClick}>
      Download PDF
    </button>
  );
}
