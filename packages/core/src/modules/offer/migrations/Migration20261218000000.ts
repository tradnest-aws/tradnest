import { Migration } from "@medusajs/framework/mikro-orm/migrations"

/**
 * Offers are sold without stock management. Existing rows were created
 * with the flag on; turn them off so checkout does not reserve units.
 */
export class Migration20261218000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `ALTER TABLE "offer" ALTER COLUMN "manage_inventory" SET DEFAULT false;`,
    )
    this.addSql(
      `UPDATE "offer" SET "manage_inventory" = false WHERE "manage_inventory" = true;`,
    )
  }

  override async down(): Promise<void> {
    this.addSql(
      `ALTER TABLE "offer" ALTER COLUMN "manage_inventory" SET DEFAULT true;`,
    )
  }
}
