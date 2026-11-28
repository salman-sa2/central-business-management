CREATE TABLE public.users (
    "userID" BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    "roleID" BIGINT NOT NULL,
    "companyID" BIGINT,
    "branchID" BIGINT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_users_role
        FOREIGN KEY ("roleID")
        REFERENCES public.roles ("roleID"),

    CONSTRAINT fk_users_company
        FOREIGN KEY ("companyID")
        REFERENCES public.companies ("companyID"),

    CONSTRAINT fk_users_branch
        FOREIGN KEY ("branchID")
        REFERENCES public.branches ("branchID")
);
