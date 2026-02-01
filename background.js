// background.js (Service Worker)
chrome.runtime.onInstalled.addListener(() => {
  // 親メニュー
  chrome.contextMenus.create({
    id: "xlink-root",
    title: "xLink",
    contexts: ["page"]
  });

  // サブメニュー: プレーンテキスト "<title> <url>"
  chrome.contextMenus.create({
    id: "xlink-plain",
    parentId: "xlink-root",
    title: 'Plain: "<title> <url>"',
    contexts: ["page"]
  });

  // 派生プレーン: 絵文字付きバリエーション
  chrome.contextMenus.create({
    id: "xlink-link",
    parentId: "xlink-root",
    title: 'Link: "🔗 <title> <url>"',
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "xlink-movie",
    parentId: "xlink-root",
    title: 'Movie: "🎥 <title> <url>"',
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "xlink-tv",
    parentId: "xlink-root",
    title: 'TV: "📺 <title> <url>"',
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "xlink-book",
    parentId: "xlink-root",
    title: 'Book: "📕 <title> <url>"',
    contexts: ["page"]
  });

  // サブメニュー: リッチテキスト (Hyperlink)
  chrome.contextMenus.create({
    id: "xlink-rich1",
    parentId: "xlink-root",
    title: "HTML1",
    contexts: ["page"]
  });

  // サブメニュー: リッチテキスト2 (タイトルと URL を両方表示)
  chrome.contextMenus.create({
    id: "xlink-rich2",
    parentId: "xlink-root",
    title: 'HTML2: +URL',
    contexts: ["page"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab || !tab.id) return;

  let mode;
  if (info.menuItemId === "xlink-rich1") mode = "html1";
  else if (info.menuItemId === "xlink-rich2") mode = "html2";
  else if (info.menuItemId === "xlink-link") mode = "plain-link";
  else if (info.menuItemId === "xlink-movie") mode = "plain-movie";
  else if (info.menuItemId === "xlink-tv") mode = "plain-tv";
  else if (info.menuItemId === "xlink-book") mode = "plain-book";
  else mode = "plain";

  const title = tab.title || "";
  const url = tab.url || "";

  // Tab 上で実行する関数。arguments で title,url,mode を渡す。
  const func = (titleArg, urlArg, modeArg) => {
    // HTML エスケープ（表示用）
    const escapeHtml = (s) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    // URL を属性に入れるとき用の簡易エスケープ（" と & を中心に）
    const escapeAttr = (s) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const plain = `${titleArg} ${urlArg}`;
    const plainLink = `🔗 ${titleArg} ${urlArg}`;
    const plainMovie = `🎥 ${titleArg} ${urlArg}`;
    const plainTV = `📺 ${titleArg} ${urlArg}`;
    const plainBook = `📕 ${titleArg} ${urlArg}`;

    // plain のバリエーション選択
    let plainToWrite = plain;
    if (modeArg === "plain-link") plainToWrite = plainLink;
    else if (modeArg === "plain-movie") plainToWrite = plainMovie;
    else if (modeArg === "plain-tv") plainToWrite = plainTV;
    else if (modeArg === "plain-book") plainToWrite = plainBook;

    const html1 = `<a href="${escapeAttr(urlArg)}">${escapeHtml(titleArg)}</a>`;
    const html2 = `<a href="${escapeAttr(urlArg)}">${escapeHtml(titleArg)} : ${escapeHtml(urlArg)}</a>`;

    // まず navigator.clipboard.write を試す（text/html と text/plain を同時に入れられる）
    if (navigator.clipboard && navigator.clipboard.write) {
      try {
        if (modeArg === "html1" || modeArg === "html2") {
          const htmlToWrite = modeArg === "html2" ? html2 : html1;
          const blobHtml = new Blob([htmlToWrite], { type: "text/html" });
          const blobPlain = new Blob([plainToWrite], { type: "text/plain" });
          const item = new ClipboardItem({
            "text/html": blobHtml,
            "text/plain": blobPlain
          });
          navigator.clipboard.write([item]).catch((e) => {
            fallbackCopy(modeArg, plainToWrite, htmlToWrite);
          });
        } else {
          navigator.clipboard.writeText(plainToWrite).catch((e) => {
            // HTML フォールバックには html2 を渡す（元実装の意図を維持）
            fallbackCopy(modeArg, plainToWrite, html2);
          });
        }
        return;
      } catch (e) {
        // fallthrough to fallback
      }
    }

    // フォールバック: execCommand('copy') で HTML をコピー
    function fallbackCopy(mode, plainText, htmlText) {
      if (mode === "html1" || mode === "html2") {
        const div = document.createElement("div");
        div.style.position = "fixed";
        div.style.left = "-99999px";
        div.style.top = "0";
        div.innerHTML = htmlText;
        document.body.appendChild(div);

        const range = document.createRange();
        range.selectNodeContents(div);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);

        try {
          document.execCommand("copy");
        } catch (e) {
          // 最後の手段としてプレーンテキストをコピー
          copyPlain(plainText);
        }

        sel.removeAllRanges();
        document.body.removeChild(div);
      } else {
        copyPlain(plainText);
      }
    }

    function copyPlain(text) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-99999px";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch (e) {
        // 失敗しても何もしない
      }
      document.body.removeChild(ta);
    }
  };

  // tab に対して実行（ユーザーが右クリックしたことでアクティブタブの許可が与えられる）
  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func,
    args: [title, url, mode]
  }).catch((err) => {
    console.error("executeScript error:", err);
  });
});
