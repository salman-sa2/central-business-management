# Database Tables - جداول قاعدة البيانات

عدد الجداول: 11

- **PK**: مفتاح أساسي.
- **FK**: مفتاح أجنبي.


## 1. companies — الشركات


| `companyID` | PK |
| `name` | — |
| `description` | — |
| `created_at` | — |
| `updated_at` | — |

## 2. business_units — وحدات الأعمال


| `business_unitID` | PK |
| `companyID` | FK |
| `name` | — |
| `sector` | — |
| `description` | — |
| `created_at` | — |
| `updated_at` | — |

## 3. branches — الفروع


| `branchID` | PK |
| `business_unitID` | FK |
| `name` | — |
| `city` | — |
| `address` | — |
| `is_active` | — |
| `created_at` | — |
| `updated_at` | — |

## 4. roles — الأدوار


| `roleID` | PK |
| `name` | — |
| `level` | — |

## 5. users — المستخدمون


| `userID` | PK |
| `name` | — |
| `email` | — |
| `password_hash` | — |
| `roleID` | FK |
| `companyID` | FK |
| `branchID` | FK |
| `is_active` | — |
| `created_at` | — |
| `updated_at` | — |

## 6. products — المنتجات


| `productID` | PK |
| `business_unitID` | FK |
| `product_code` | — |
| `name` | — |
| `category` | — |
| `is_active` | — |
| `created_at` | — |
| `updated_at` | — |

## 7. data_sources — مصادر البيانات


| `data_sourceID` | PK |
| `branchID` | FK |
| `name` | — |
| `source_type` | — |
| `is_active` | — |
| `configuration` | — |
| `created_at` | — |
| `updated_at` | — |

## 8. product_mappings — ربط المنتجات بالمصادر


| `product_mappingID` | PK |
| `productID` | FK |
| `data_sourceID` | FK |
| `external_product_code` | — |
| `external_product_name` | — |

## 9. sales_transactions — معاملات المبيعات


| `sales_transactionID` | PK |
| `branchID` | FK |
| `productID` | FK |
| `transaction_date` | — |
| `quantity` | — |
| `unit_price` | — |
| `total_amount` | — |
| `data_sourceID` | FK |
| `external_transactionID` | — |
| `created_at` | — |

## 10. financial_records — السجلات المالية


| `financial_recordID` | PK |
| `branchID` | FK |
| `record_date` | — |
| `record_type` | — |
| `amount` | — |
| `notes` | — |
| `import_logID` | FK |
| `data_sourceID` | FK |
| `created_by` | FK |
| `created_at` | — |
| `updated_at` | — |

## 11. import_logs — سجلات الاستيراد


| `import_logID` | PK |
| `branchID` | FK |
| `data_sourceID` | FK |
| `import_type` | — |
| `file_name` | — |
| `status` | — |
| `total_rows` | — |
| `successful_rows` | — |
| `failed_rows` | — |
| `error_message` | — |
| `started_at` | — |
| `completed_at` | — |
| `created_by` | FK |
| `created_at` | — |
 
