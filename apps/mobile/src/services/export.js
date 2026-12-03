import { Platform } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";

const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

const csv = (v) => {
  const s = String(v ?? "");
  return (
    '"' + (/^[=+@\-\t\r]/.test(s) ? "'" : "") + s.replace(/"/g, '""') + '"'
  );
};

export async function download(name, rows, format = "csv") {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter(
    (k) => !k.startsWith("_") && k !== "files",
  );
  const title = name;
  if (format === "pdf") {
    const html =
      '<html><meta charset="utf-8"><style>body{font:14px sans-serif;color:#294532;padding:32px}td,th{text-align:left;border-bottom:1px solid #ddd;padding:8px}table{border-collapse:collapse;width:100%}</style><h1>DoomFarm</h1><h2>' +
      esc(title) +
      "</h2><table><tr>" +
      cols.map((c) => "<th>" + esc(c) + "</th>").join("") +
      "</tr>" +
      rows
        .map(
          (r) =>
            "<tr>" +
            cols.map((c) => "<td>" + esc(r[c]) + "</td>").join("") +
            "</tr>",
        )
        .join("") +
      "</table></html>";
    if (Platform.OS === "web") {
      const win = window.open("", "_blank");
      if (!win) throw Error("Allow pop-ups to print or save a PDF.");
      win.document.write(html);
      win.document.close();
      win.focus();
      win.print();
      return;
    }
    const file = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(file.uri, { mimeType: "application/pdf" });
    return;
  }
  const contents =
    format === "json"
      ? JSON.stringify(rows, null, 2)
      : "\ufeff" +
        [
          cols.map(csv).join(","),
          ...rows.map((r) => cols.map((c) => csv(r[c])).join(",")),
        ].join("\r\n");
  const filename = name.replace(/[^\w-]+/g, "-") + "." + format;
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(
      new Blob([contents], {
        type: format === "json" ? "application/json" : "text/csv;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } else {
    const file = new File(Paths.cache, filename);
    file.create({ overwrite: true });
    file.write(contents);
    await Sharing.shareAsync(file.uri);
  }
}
