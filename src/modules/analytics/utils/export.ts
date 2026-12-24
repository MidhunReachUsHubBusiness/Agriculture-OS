export type ExportCell = string | number | boolean | null | undefined;

export interface ExportSheet {
  name: string;
  headers: string[];
  rows: ExportCell[][];
}

function escapeCsvCell(value: ExportCell): string {
  const raw = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/**
 * Generates an RFC-4180 CSV with UTF-8 BOM for clean Excel opening.
 */
export function buildCsvReport(headers: string[], rows: ExportCell[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Report";
}

/**
 * Generates a multi-worksheet Excel SpreadsheetML (.xls) document with styled headers.
 * Opens natively in Microsoft Excel, LibreOffice Calc, and Google Sheets with zero extra packages.
 */
export function buildExcelXmlReport(
  title: string,
  sheets: ExportSheet[]
): string {
  const worksheetXml = sheets
    .map((sheet) => {
      const safeName = escapeXml(sanitizeSheetName(sheet.name));
      const colXml = sheet.headers
        .map(() => `<Column ss:AutoFitWidth="1" ss:Width="120"/>`)
        .join("");

      const headerRow = `<Row ss:StyleID="Header">${sheet.headers
        .map(
          (h) =>
            `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
        )
        .join("")}</Row>`;

      const dataRows = sheet.rows
        .map((row) => {
          const cells = row
            .map((cell) => {
              if (typeof cell === "number" && Number.isFinite(cell)) {
                return `<Cell><Data ss:Type="Number">${cell}</Data></Cell>`;
              }
              const text = cell === null || cell === undefined ? "" : String(cell);
              return `<Cell><Data ss:Type="String">${escapeXml(text)}</Data></Cell>`;
            })
            .join("");
          return `<Row>${cells}</Row>`;
        })
        .join("");

      return `<Worksheet ss:Name="${safeName}"><Table>${colXml}${headerRow}${dataRows}</Table></Worksheet>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
    <Title>${escapeXml(title)}</Title>
    <Author>AgriCore ERP</Author>
  </DocumentProperties>
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Font ss:FontName="Calibri" ss:Size="10"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#166534" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  ${worksheetXml}
</Workbook>`;
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(0, maxLen - 3))}...`;
}

/**
 * Generates a valid, dependency-free binary PDF 1.4 tabular report (Letter Landscape).
 */
export function buildPdfReport(params: {
  title: string;
  subtitle: string;
  kpis?: Array<{ label: string; value: string }>;
  headers: string[];
  rows: ExportCell[][];
}): Buffer {
  const pageWidth = 792;
  const pageHeight = 612;
  const marginX = 36;
  const usableWidth = pageWidth - marginX * 2;
  const colCount = Math.max(1, params.headers.length);
  const colWidth = usableWidth / colCount;
  const maxCharsPerCol = Math.max(8, Math.floor(colWidth / 5.1));

  const linesPerPage: string[][] = [];
  let currentOps: string[] = [];

  const startNewPage = (isFirst: boolean) => {
    currentOps = [];
    // Header bar
    currentOps.push("0.086 0.396 0.204 rg");
    currentOps.push(`${marginX} ${pageHeight - 66} ${usableWidth} 36 re f`);
    currentOps.push("1 1 1 rg");
    currentOps.push(
      `BT /F2 14 Tf ${marginX + 12} ${pageHeight - 48} Td (${escapePdfText(
        truncateText(params.title, 85)
      )}) Tj ET`
    );
    currentOps.push("0.2 0.2 0.2 rg");
    currentOps.push(
      `BT /F1 8 Tf ${marginX} ${pageHeight - 80} Td (${escapePdfText(
        truncateText(params.subtitle, 130)
      )}) Tj ET`
    );

    let y = pageHeight - 102;
    if (isFirst && params.kpis && params.kpis.length > 0) {
      currentOps.push("0.94 0.97 0.94 rg");
      currentOps.push(`${marginX} ${y - 34} ${usableWidth} 40 re f`);
      currentOps.push("0.1 0.1 0.1 rg");
      const kpiCols = Math.min(5, params.kpis.length);
      const kpiWidth = usableWidth / kpiCols;
      params.kpis.slice(0, 5).forEach((kpi, idx) => {
        const kx = marginX + idx * kpiWidth + 8;
        currentOps.push(
          `BT /F1 7 Tf ${kx} ${y - 8} Td (${escapePdfText(
            truncateText(kpi.label, 24)
          )}) Tj ET`
        );
        currentOps.push(
          `BT /F2 11 Tf ${kx} ${y - 24} Td (${escapePdfText(
            truncateText(kpi.value, 18)
          )}) Tj ET`
        );
      });
      y -= 52;
    }

    // Table header row
    currentOps.push("0.88 0.93 0.88 rg");
    currentOps.push(`${marginX} ${y - 14} ${usableWidth} 18 re f`);
    currentOps.push("0.08 0.25 0.14 rg");
    params.headers.forEach((header, idx) => {
      const tx = marginX + idx * colWidth + 4;
      currentOps.push(
        `BT /F2 8 Tf ${tx.toFixed(1)} ${y - 8} Td (${escapePdfText(
          truncateText(header, maxCharsPerCol)
        )}) Tj ET`
      );
    });

    linesPerPage.push(currentOps);
    return y - 26;
  };

  let cursorY = startNewPage(true);

  if (params.rows.length === 0) {
    currentOps.push("0.4 0.4 0.4 rg");
    currentOps.push(
      `BT /F1 9 Tf ${marginX + 6} ${cursorY} Td (No records match the selected filters.) Tj ET`
    );
  } else {
    params.rows.forEach((row, rowIdx) => {
      if (cursorY < 48) {
        cursorY = startNewPage(false);
      }
      if (rowIdx % 2 === 1) {
        currentOps.push("0.97 0.98 0.97 rg");
        currentOps.push(
          `${marginX} ${cursorY - 4} ${usableWidth} 14 re f`
        );
      }
      currentOps.push("0.15 0.15 0.15 rg");
      row.forEach((cell, colIdx) => {
        const text =
          cell === null || cell === undefined ? "-" : String(cell);
        const tx = marginX + colIdx * colWidth + 4;
        currentOps.push(
          `BT /F1 7.5 Tf ${tx.toFixed(1)} ${cursorY} Td (${escapePdfText(
            truncateText(text, maxCharsPerCol)
          )}) Tj ET`
        );
      });
      cursorY -= 14;
    });
  }

  // Footer page numbers
  linesPerPage.forEach((ops, idx) => {
    ops.push("0.45 0.45 0.45 rg");
    ops.push(
      `BT /F1 7 Tf ${marginX} 20 Td (Generated by AgriCore ERP  |  Page ${
        idx + 1
      } of ${linesPerPage.length}) Tj ET`
    );
  });

  // Assemble PDF objects
  const objects: string[] = [];
  const pushObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = pushObj(""); // placeholder 1
  const pagesId = pushObj(""); // placeholder 2
  const fontRegularId = pushObj(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
  );
  const fontBoldId = pushObj(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"
  );

  const pageIds: number[] = [];
  for (const ops of linesPerPage) {
    const stream = ops.join("\n");
    const contentId = pushObj(
      `<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream`
    );
    const pageId = pushObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds
    .map((id) => `${id} 0 R`)
    .join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  objects.forEach((obj, idx) => {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${idx + 1} 0 obj\n${obj}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
