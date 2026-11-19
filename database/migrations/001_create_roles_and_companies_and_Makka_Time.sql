SELECT current_database(), current_user;

CREATE TABLE roles (
    "roleID" BIGSERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    level SMALLINT NOT NULL CHECK (level > 0)
);

CREATE TABLE companies (
    "companyID" BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO roles (name, level)
VALUES
    ('ADMIN', 1),
    ('COMPANY_MANAGER', 2),
    ('BRANCH_MANAGER', 3),
    ('ACCOUNTANT', 4);    

ALTER DATABASE postgres
SET timezone TO 'Asia/Riyadh';            