import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const globalForPrisma = global as unknown as { prisma: PrismaClient };

let prismaClientInstance: PrismaClient;

if (globalForPrisma.prisma) {
  prismaClientInstance = globalForPrisma.prisma;
} else {
  const connectionString = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/freestream?schema=public";
  
  // Create connection pool
  const pool = new pg.Pool({ connectionString });
  
  // Initialize adapter for Prisma 7 PostgreSQL direct connection
  const adapter = new PrismaPg(pool);
  
  prismaClientInstance = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prismaClientInstance;
  }
}

export const prisma = prismaClientInstance;
