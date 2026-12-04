(function () {
  var dropzone = document.getElementById("md-dropzone");
  var fileInput = document.getElementById("md-file-input");
  var pickBtn = document.getElementById("md-pick-btn");
  var pasteArea = document.getElementById("md-paste-input");
  var openBtn = document.getElementById("md-open-btn");
  var errorBox = document.getElementById("md-dropzone-error");
  var MAX_BYTES = 8 * 1024 * 1024;

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = !msg;
  }

  function handoffAndLaunch(name, source) {
    showError("");
    if (!source || !source.trim()) {
      showError("Please choose a Markdown file or paste Markdown content first.");
      return;
    }
    if (source.length > MAX_BYTES) {
      showError("Markdown input exceeds the 8 MB limit.");
      return;
    }
    try {
      sessionStorage.setItem(
        "mdstudio_pending_open",
        JSON.stringify({ name: name || "Untitled.md", source: source })
      );
      window.location.assign("/");
    } catch (_err) {
      showError("Browser session storage is unavailable. Try launching MD Studio directly.");
    }
  }

  function readAndOpenFile(file) {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      showError("Selected file exceeds the 8 MB size limit.");
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      handoffAndLaunch(file.name, String(reader.result || ""));
    };
    reader.onerror = function () {
      showError("Could not read file. Ensure it is UTF-8 encoded.");
    };
    reader.readAsText(file, "UTF-8");
  }

  if (pickBtn && fileInput) {
    pickBtn.addEventListener("click", function () {
      fileInput.click();
    });
    fileInput.addEventListener("change", function () {
      if (fileInput.files && fileInput.files[0]) {
        readAndOpenFile(fileInput.files[0]);
      }
    });
  }

  if (openBtn && pasteArea) {
    openBtn.addEventListener("click", function () {
      handoffAndLaunch("Opened Document.md", pasteArea.value);
    });
  }

  if (dropzone) {
    dropzone.addEventListener("dragover", function (e) {
      e.preventDefault();
      dropzone.classList.add("drag-over");
    });
    dropzone.addEventListener("dragleave", function (e) {
      if (e.target === dropzone) {
        dropzone.classList.remove("drag-over");
      }
    });
    dropzone.addEventListener("drop", function (e) {
      e.preventDefault();
      dropzone.classList.remove("drag-over");
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) {
        readAndOpenFile(file);
      }
    });
  }
})();
