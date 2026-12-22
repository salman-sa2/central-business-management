using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json;

namespace CentralBusinessManagement.Models;

[Table("products", Schema = "public")]
public class Product
{
    [Key, Column("productID")] public long Id { get; set; }
    [Column("business_unitID")] public long UnitId { get; set; }
    [Column("product_code")] public string Code { get; set; } = "";
    [Column("name")] public string Name { get; set; } = "";
    [Column("category")] public string? Category { get; set; }
    [Column("is_active")] public bool Active { get; set; }
    [Column("updated_at")] public DateTime Updated { get; set; }
}

[Table("data_sources", Schema = "public")]
public class Source
{
    [Key, Column("data_sourceID")] public long Id { get; set; }
    [Column("branchID")] public long BranchId { get; set; }
    [Column("name")] public string Name { get; set; } = "";
    [Column("source_type")] public string Kind { get; set; } = "";
    [Column("is_active")] public bool Active { get; set; }
    [Column("configuration", TypeName = "jsonb")] public string Config { get; set; } = "{}";
    [Column("updated_at")] public DateTime Updated { get; set; }
    // Eski kaynaklarda boş JSON tüm uygun kayıt türlerine izin verir.
    public Settings Connection() => JsonSerializer.Deserialize<Settings>(Config) ?? new();
    public string[] Types() => Connection().Types ?? Services.Business.Kinds;
    public sealed record Settings(string[]? Types = null, Dictionary<string, string>? Endpoints = null);
}

[Table("product_mappings", Schema = "public")]
public class Mapping
{
    [Key, Column("product_mappingID")] public long Id { get; set; }
    [Column("productID")] public long ProductId { get; set; }
    [Column("data_sourceID")] public long SourceId { get; set; }
    [Column("external_product_code")] public string Code { get; set; } = "";
}

[Table("sales_transactions", Schema = "public")]
public class Sale
{
    [Column("currency")] public string Currency { get; set; } = "TRY";
    [Column("import_id")] public long? ImportId { get; set; }
    [Key, Column("sales_transactionID")] public long Id { get; set; }
    [Column("branchID")] public long BranchId { get; set; }
    [Column("productID")] public long ProductId { get; set; }
    [Column("transaction_date")] public DateTime Date { get; set; }
    [Column("quantity")] public int Quantity { get; set; }
    [Column("unit_price")] public decimal Price { get; set; }
    [Column("total_amount")] public decimal Amount { get; set; }
    [Column("data_sourceID")] public long SourceId { get; set; }
    [Column("external_transactionID")] public string? ExternalId { get; set; }
}

[Table("import_logs", Schema = "public")]
public class ImportLog
{
    [Column("record_type")] public string? RecordType { get; set; }
    [Key, Column("import_logID")] public long Id { get; set; }
    [Column("branchID")] public long BranchId { get; set; }
    [Column("data_sourceID")] public long SourceId { get; set; }
    [Column("import_type")] public string Kind { get; set; } = "";
    [Column("file_name")] public string? FileName { get; set; }
    [Column("status")] public string Status { get; set; } = "RUNNING";
    [Column("total_rows")] public int Total { get; set; }
    [Column("successful_rows")] public int Successful { get; set; }
    [Column("failed_rows")] public int Failed { get; set; }
    [Column("error_message")] public string? Error { get; set; }
    [Column("started_at")] public DateTime Started { get; set; } = DateTime.UtcNow;
    [Column("completed_at")] public DateTime? Completed { get; set; }
    [Column("created_by")] public long CreatedBy { get; set; }
}
