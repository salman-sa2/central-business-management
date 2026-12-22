using CentralBusinessManagement.Models;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CentralBusinessManagement.Data;

[Table("audit_events", Schema = "public")]
public class AuditEvent
{
    [Key, Column("id")] public long Id { get; set; }
    [Column("actor_id")] public long ActorId { get; set; }
    [Column("company_id")] public long? CompanyId { get; set; }
    [Column("branch_id")] public long? BranchId { get; set; }
    [Column("entity")] public string Entity { get; set; } = "";
    [Column("action")] public string Action { get; set; } = "";
    [Column("entity_id")] public long? EntityId { get; set; }
    [Column("outcome")] public string Outcome { get; set; } = "SUCCESS";
    [Column("occurred_at")] public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
}

public partial class AppDbContext
{
    public long? ActorId { get; set; }
    public bool AcceptingInvitation { get; set; }
    public DbSet<AuditEvent> Audit => Set<AuditEvent>();

    // Kimlikler üretildikten sonra denetim olayını aynı işlemde yazarız.
    // Toplu aktarımlar satır başına değil, import_logs kaydı üzerinden izlenir.
    public override async Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        var tracked = ChangeTracker.Entries().Where(e => e.State is EntityState.Added or EntityState.Modified &&
            e.Entity is not (Sale or AuditEvent or FinancialRecord { LogId: not null })).Select(e => new
            {
                e.Entity,
                Action = e.State == EntityState.Added ? "create" : e.Entity is FinancialRecord ? "void" :
                    e.Entity is User && e.Property(nameof(User.RoleId)).IsModified ? "roleChange" :
                    e.Entity is User && (e.Property(nameof(User.BranchId)).IsModified || e.Property(nameof(User.CompanyId)).IsModified) ? "assign" : "edit"
            }).ToList();
        if (ActorId == null || tracked.Count == 0) return await base.SaveChangesAsync(ct);
        await using var tx = Database.CurrentTransaction == null ? await Database.BeginTransactionAsync(ct) : null;
        var count = await base.SaveChangesAsync(ct);
        foreach (var item in tracked)
        {
            var evt = new AuditEvent { ActorId = ActorId.Value, Action = item.Action };
            long? unit = null;
            switch (item.Entity)
            {
                case Company c: evt.Entity = "company"; evt.EntityId = evt.CompanyId = c.CompanyId; break;
                case BusinessUnit u: evt.Entity = "unit"; evt.EntityId = u.BusinessUnitId; evt.CompanyId = u.CompanyId; break;
                case Branch b: evt.Entity = "branch"; evt.EntityId = evt.BranchId = b.BranchId; unit = b.BusinessUnitId; break;
                case User a: if (AcceptingInvitation) { evt.ActorId = a.UserId; evt.Action = "accept"; } evt.Entity = "users"; evt.EntityId = a.UserId; evt.CompanyId = a.CompanyId; evt.BranchId = a.BranchId; break;
                case Product p: evt.Entity = "products"; evt.EntityId = p.Id; unit = p.UnitId; break;
                case Source s: evt.Entity = "source"; evt.EntityId = s.Id; evt.BranchId = s.BranchId; break;
                case Mapping m: evt.Entity = "mapping"; evt.EntityId = m.Id; evt.BranchId = await Sources.Where(s => s.Id == m.SourceId).Select(s => s.BranchId).SingleAsync(ct); break;
                case FinancialRecord r: evt.Entity = "entry"; evt.EntityId = r.FinancialRecordId; evt.BranchId = r.BranchId; break;
                case ImportLog l: evt.Entity = "imports"; evt.EntityId = l.Id; evt.BranchId = l.BranchId; evt.Action = l.Kind == "API" ? "sync" : "imports"; evt.Outcome = l.Status; break;
                default: continue;
            }
            if (evt.CompanyId == null && (unit != null || evt.BranchId != null))
                evt.CompanyId = await BusinessUnits.Where(u => u.BusinessUnitId == unit || Branches.Any(b => b.BranchId == evt.BranchId && b.BusinessUnitId == u.BusinessUnitId)).Select(u => u.CompanyId).SingleAsync(ct);
            Audit.Add(evt);
        }
        await base.SaveChangesAsync(ct);
        if (tx != null) await tx.CommitAsync(ct);
        return count;
    }
}
