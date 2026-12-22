using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml;
using ClosedXML.Excel;
using CsvHelper;
using CsvHelper.Configuration;

namespace CentralBusinessManagement.Services;

public record Table(string[] Headers, List<string[]> Rows, string[] Sheets);
public static class Tabular
{
    public static Table Read(Stream stream, bool excel, string encoding, string? sheet)
    {
        List<string[]> data = [];
        string[] sheets = [];
        void Add(string[] row)
        {
            if (row.Length > 40 || row.Any(s => s.Length > 1000 || s.Contains('\0')) || data.Count > 2000) throw new InvalidDataException();
            if (row.Any(s => !string.IsNullOrWhiteSpace(s))) data.Add(row);
        }
        if (excel)
        {
            InspectArchive(stream);
            using var book = new XLWorkbook(stream);
            sheets = book.Worksheets.Select(w => w.Name).ToArray();
            var page = sheet == null ? book.Worksheets.First() : book.Worksheet(sheet);
            var width = page.LastColumnUsed()?.ColumnNumber() ?? 0;
            var height = page.LastRowUsed()?.RowNumber() ?? 0;
            if (width is < 1 or > 40 || height > 2001) throw new InvalidDataException();
            for (int i = 1; i <= height; i++)
            {
                Add(Enumerable.Range(1, width).Select(j =>
                {
                    var cell = page.Cell(i, j);
                    if (cell.HasFormula || cell.DataType == XLDataType.Error) throw new InvalidDataException();
                    return cell.DataType == XLDataType.DateTime ? cell.GetDateTime().ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
                        : cell.Value.ToString(CultureInfo.InvariantCulture);
                }).ToArray());
            }
        }
        else
        {
            Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
            var codec = encoding switch
            {
                "1254" or "1256" => Encoding.GetEncoding(int.Parse(encoding), EncoderFallback.ExceptionFallback, DecoderFallback.ExceptionFallback),
                "utf8" => new UTF8Encoding(true, true),
                _ => throw new InvalidDataException()
            };
            using var reader = new StreamReader(stream, codec, false);
            using var csv = new CsvReader(reader, new CsvConfiguration(CultureInfo.InvariantCulture)
            {
                DetectDelimiter = true,
                DetectDelimiterValues = [",", ";", "\t"],
                MaxFieldSize = 1001,
                DetectColumnCountChanges = true,
                ExceptionMessagesContainRawData = false
            });
            while (csv.Read()) Add(csv.Parser.Record!);
        }
        if (data.Count < 2 || data[0].Any(string.IsNullOrWhiteSpace) || data[0].Distinct().Count() != data[0].Length) throw new InvalidDataException();
        return new(data[0], data.Skip(1).ToList(), sheets);
    }

    // Arşivi diske açmadan gerçek boyut, XML derinliği, formül ve dış ilişkileri denetler.
    private static void InspectArchive(Stream stream)
    {
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Read, true))
        {
            if (zip.Entries.Count > 100 || zip.GetEntry("xl/workbook.xml") == null) throw new InvalidDataException();
            long remaining = 8_000_000;
            var nodes = 0;
            var buffer = new byte[8192];
            foreach (var entry in zip.Entries)
            {
                if (entry.FullName.Contains("..") || entry.FullName.StartsWith('/') || entry.FullName.Contains('\\')
                    || !(entry.Name.EndsWith(".xml") || entry.Name.EndsWith(".rels") || entry.Name.EndsWith(".psmdcp"))) throw new InvalidDataException();
                using var content = entry.Open();
                using var part = new MemoryStream();
                int size;
                while ((size = content.Read(buffer)) > 0)
                {
                    if ((remaining -= size) < 0) throw new InvalidDataException();
                    part.Write(buffer, 0, size);
                }
                part.Position = 0;
                using var xml = XmlReader.Create(part, new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null });
                while (xml.Read())
                    if (++nodes > 300000 || xml.Depth > 50 || xml.LocalName is "f" or "mergeCell" ||
                        xml.GetAttribute("TargetMode") == "External" || xml.GetAttribute("ContentType")?.Contains("macroEnabled") == true)
                        throw new InvalidDataException();
            }
        }
        stream.Position = 0;
    }
}
