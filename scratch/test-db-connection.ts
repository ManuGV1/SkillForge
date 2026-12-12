import { db } from "../src/lib/db";

async function main() {
  try {
    console.log("Testing PostgreSQL connection...");
    const res = await db.$queryRawUnsafe("SELECT current_database(), current_user, version();");
    console.log("PostgreSQL Connected successfully:", res);

    // Check if tables exist
    const tables = await db.$queryRawUnsafe(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);
    console.log("Existing tables in database:", tables);

    // Check placement research tables
    const researchSourceExists = await db.$queryRawUnsafe(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'PlacementResearchSource'
      );
    `);
    console.log("PlacementResearchSource table exists:", researchSourceExists);

    const researchItemExists = await db.$queryRawUnsafe(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'PlacementResearchItem'
      );
    `);
    console.log("PlacementResearchItem table exists:", researchItemExists);

    process.exit(0);
  } catch (err: any) {
    console.error("Database connection or query failed:", err.message);
    process.exit(1);
  }
}

main();
