<div dir="rtl">

# جداول قاعدة البيانات

عدد الجداول بعد الترحيل <bdi dir="ltr"><code>015</code></bdi>: 12. الرسم الأصلي يعرض الجداول الأحد عشر الأولى. راجع [دليل الترحيل](../DATABASE.md) قبل تشغيل النسخة الجديدة.

- **PK**: مفتاح أساسي.
- **FK**: مفتاح أجنبي.


## 1. الشركات — <bdi dir="ltr"><code>companies</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>companyID</code></bdi> | PK |
| <bdi dir="ltr"><code>reporting_currency</code></bdi> | — |
| <bdi dir="ltr"><code>is_active</code></bdi> | — |
| <bdi dir="ltr"><code>name</code></bdi> | — |
| <bdi dir="ltr"><code>description</code></bdi> | — |
| <bdi dir="ltr"><code>created_at</code></bdi> | — |
| <bdi dir="ltr"><code>updated_at</code></bdi> | — |

## 2. وحدات الأعمال — <bdi dir="ltr"><code>business_units</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>business_unitID</code></bdi> | PK |
| <bdi dir="ltr"><code>companyID</code></bdi> | FK |
| <bdi dir="ltr"><code>name</code></bdi> | — |
| <bdi dir="ltr"><code>sector</code></bdi> | — |
| <bdi dir="ltr"><code>is_active</code></bdi> | — |
| <bdi dir="ltr"><code>description</code></bdi> | — |
| <bdi dir="ltr"><code>created_at</code></bdi> | — |
| <bdi dir="ltr"><code>updated_at</code></bdi> | — |

## 3. الفروع — <bdi dir="ltr"><code>branches</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>branchID</code></bdi> | PK |
| <bdi dir="ltr"><code>business_unitID</code></bdi> | FK |
| <bdi dir="ltr"><code>name</code></bdi> | — |
| <bdi dir="ltr"><code>city</code></bdi> | — |
| <bdi dir="ltr"><code>address</code></bdi> | — |
| <bdi dir="ltr"><code>is_active</code></bdi> | — |
| <bdi dir="ltr"><code>created_at</code></bdi> | — |
| <bdi dir="ltr"><code>updated_at</code></bdi> | — |

## 4. الأدوار — <bdi dir="ltr"><code>roles</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>roleID</code></bdi> | PK |
| <bdi dir="ltr"><code>name</code></bdi> | — |
| <bdi dir="ltr"><code>level</code></bdi> | — |

## 5. المستخدمون — <bdi dir="ltr"><code>users</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>userID</code></bdi> | PK |
| <bdi dir="ltr"><code>name</code></bdi> | — |
| <bdi dir="ltr"><code>email</code></bdi> | — |
| <bdi dir="ltr"><code>password_hash</code></bdi> | — |
| <bdi dir="ltr"><code>roleID</code></bdi> | FK |
| <bdi dir="ltr"><code>companyID</code></bdi> | FK |
| <bdi dir="ltr"><code>branchID</code></bdi> | FK |
| <bdi dir="ltr"><code>is_active</code></bdi> | — |
| <bdi dir="ltr"><code>created_at</code></bdi> | — |
| <bdi dir="ltr"><code>updated_at</code></bdi> | — |

## 6. المنتجات — <bdi dir="ltr"><code>products</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>productID</code></bdi> | PK |
| <bdi dir="ltr"><code>business_unitID</code></bdi> | FK |
| <bdi dir="ltr"><code>product_code</code></bdi> | — |
| <bdi dir="ltr"><code>name</code></bdi> | — |
| <bdi dir="ltr"><code>category</code></bdi> | — |
| <bdi dir="ltr"><code>is_active</code></bdi> | — |
| <bdi dir="ltr"><code>created_at</code></bdi> | — |
| <bdi dir="ltr"><code>updated_at</code></bdi> | — |

## 7. مصادر البيانات — <bdi dir="ltr"><code>data_sources</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>data_sourceID</code></bdi> | PK |
| <bdi dir="ltr"><code>branchID</code></bdi> | FK |
| <bdi dir="ltr"><code>name</code></bdi> | — |
| <bdi dir="ltr"><code>source_type</code></bdi> | — |
| <bdi dir="ltr"><code>is_active</code></bdi> | — |
| <bdi dir="ltr"><code>configuration</code></bdi> | — |
| <bdi dir="ltr"><code>created_at</code></bdi> | — |
| <bdi dir="ltr"><code>updated_at</code></bdi> | — |

## 8. ربط المنتجات بالمصادر — <bdi dir="ltr"><code>product_mappings</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>product_mappingID</code></bdi> | PK |
| <bdi dir="ltr"><code>productID</code></bdi> | FK |
| <bdi dir="ltr"><code>data_sourceID</code></bdi> | FK |
| <bdi dir="ltr"><code>external_product_code</code></bdi> | — |
| <bdi dir="ltr"><code>external_product_name</code></bdi> | — |

## 9. معاملات المبيعات — <bdi dir="ltr"><code>sales_transactions</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>sales_transactionID</code></bdi> | PK |
| <bdi dir="ltr"><code>branchID</code></bdi> | FK |
| <bdi dir="ltr"><code>productID</code></bdi> | FK |
| <bdi dir="ltr"><code>transaction_date</code></bdi> | — |
| <bdi dir="ltr"><code>quantity</code></bdi> | — |
| <bdi dir="ltr"><code>unit_price</code></bdi> | — |
| <bdi dir="ltr"><code>total_amount</code></bdi> | — |
| <bdi dir="ltr"><code>data_sourceID</code></bdi> | FK |
| <bdi dir="ltr"><code>external_transactionID</code></bdi> | — |
| <bdi dir="ltr"><code>currency</code></bdi> | — |
| <bdi dir="ltr"><code>import_id</code></bdi> | FK |
| <bdi dir="ltr"><code>created_at</code></bdi> | — |

## 10. السجلات المالية — <bdi dir="ltr"><code>financial_records</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>financial_recordID</code></bdi> | PK |
| <bdi dir="ltr"><code>external_id</code></bdi> | — |
| <bdi dir="ltr"><code>currency</code></bdi> | — |
| <bdi dir="ltr"><code>void_by</code></bdi> | FK |
| <bdi dir="ltr"><code>void_at</code></bdi> | — |
| <bdi dir="ltr"><code>void_reason</code></bdi> | — |
| <bdi dir="ltr"><code>branchID</code></bdi> | FK |
| <bdi dir="ltr"><code>record_date</code></bdi> | — |
| <bdi dir="ltr"><code>record_type</code></bdi> | — |
| <bdi dir="ltr"><code>amount</code></bdi> | — |
| <bdi dir="ltr"><code>notes</code></bdi> | — |
| <bdi dir="ltr"><code>import_logID</code></bdi> | FK |
| <bdi dir="ltr"><code>data_sourceID</code></bdi> | FK |
| <bdi dir="ltr"><code>created_by</code></bdi> | FK |
| <bdi dir="ltr"><code>created_at</code></bdi> | — |
| <bdi dir="ltr"><code>updated_at</code></bdi> | — |

## 11. سجلات الاستيراد — <bdi dir="ltr"><code>import_logs</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>import_logID</code></bdi> | PK |
| <bdi dir="ltr"><code>branchID</code></bdi> | FK |
| <bdi dir="ltr"><code>data_sourceID</code></bdi> | FK |
| <bdi dir="ltr"><code>import_type</code></bdi> | — |
| <bdi dir="ltr"><code>record_type</code></bdi> | — |
| <bdi dir="ltr"><code>file_name</code></bdi> | — |
| <bdi dir="ltr"><code>status</code></bdi> | — |
| <bdi dir="ltr"><code>total_rows</code></bdi> | — |
| <bdi dir="ltr"><code>successful_rows</code></bdi> | — |
| <bdi dir="ltr"><code>failed_rows</code></bdi> | — |
| <bdi dir="ltr"><code>error_message</code></bdi> | — |
| <bdi dir="ltr"><code>started_at</code></bdi> | — |
| <bdi dir="ltr"><code>completed_at</code></bdi> | — |
| <bdi dir="ltr"><code>created_by</code></bdi> | FK |
| <bdi dir="ltr"><code>created_at</code></bdi> | — |

## 12. سجل التدقيق — <bdi dir="ltr"><code>audit_events</code></bdi>

| الحقل | المفتاح |
|---|---|
| <bdi dir="ltr"><code>id</code></bdi> | PK |
| <bdi dir="ltr"><code>actor_id</code></bdi> | FK |
| <bdi dir="ltr"><code>company_id</code></bdi> | FK |
| <bdi dir="ltr"><code>branch_id</code></bdi> | FK |
| <bdi dir="ltr"><code>action</code></bdi> | — |
| <bdi dir="ltr"><code>entity</code></bdi> | — |
| <bdi dir="ltr"><code>entity_id</code></bdi> | — |
| <bdi dir="ltr"><code>outcome</code></bdi> | — |
| <bdi dir="ltr"><code>occurred_at</code></bdi> | — |

يخزن السجل هوية العنصر بحسب نوعه، وليس محتوى الطلب. يربط <bdi dir="ltr"><code>sales_transactions.import_id</code></bdi> المبيعات الجديدة بعملية الاستيراد؛ يبقى المرجع فارغًا للبيانات التاريخية إن لم يُعرف منفّذها.

[الترحيل 015](../database/migrations/015_reporting_and_audit.sql) اختُبر محليًا ولم يُطبّق عن بُعد ضمن هذا العمل.

</div>
