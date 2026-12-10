import type {
  CriticalStockItem,
  CriticalStockList,
  MovementType,
  ProductMovement,
  ProductMovementList,
  ProductRef,
  RecentMovement,
  RecentMovementList,
  ProductStock,
  ProductWarehouseStock,
  StockLevel,
  StockSummary,
  WarehouseStock,
} from '@ambarci/shared';
import { ApiProperty } from '@nestjs/swagger';

import { WarehouseDto } from '../inventory/warehouses.controller.js';
import { MOVEMENT_TYPES, WarehouseRefDto } from '../operations/operations.dto.js';

// Swagger için sınıf karşılıkları; alanlar packages/shared/src/stock.ts içindeki şemalarla aynı kalmak zorunda.

export class StockLevelDto implements StockLevel {
  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ example: 'PRZ-TOP-B' })
  sku!: string;

  @ApiProperty({ example: 'Topraklı priz, beyaz' })
  name!: string;

  @ApiProperty({ example: 'adet' })
  baseUnit!: string;

  @ApiProperty({ nullable: true, type: String, example: '50.000' })
  minStock!: string | null;

  @ApiProperty({ example: '120.000', description: 'Ana birimde; depoda hareketi olmayan ürün için 0' })
  quantity!: string;

  @ApiProperty({ example: '10.0000', description: 'Ana birim başına hareketli ortalama maliyet' })
  averageCost!: string;

  @ApiProperty({ description: 'Kritik stok eşiği tanımlı, depoda stok satırı var, depo aktif ve miktar eşiğin altında' })
  belowMinimum!: boolean;
}

export class WarehouseStockDto implements WarehouseStock {
  @ApiProperty({ type: WarehouseDto })
  warehouse!: WarehouseDto;

  @ApiProperty({ type: [StockLevelDto] })
  items!: StockLevelDto[];

  @ApiProperty({ description: 'Süzgece uyan toplam ürün' })
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;
}

export class ProductMovementDto implements ProductMovement {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  operationId!: string;

  @ApiProperty({ example: 1 })
  lineNo!: number;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: WarehouseRefDto })
  warehouse!: WarehouseRefDto;

  @ApiProperty({ enum: MOVEMENT_TYPES })
  type!: MovementType;

  @ApiProperty({ example: '-36.000', description: 'Ana birimde, işaretli: giriş +, çıkış −' })
  quantityChange!: string;

  @ApiProperty({ example: '10.0000' })
  unitCost!: string;

  @ApiProperty({ example: '84.000' })
  quantityAfter!: string;

  @ApiProperty({ example: '10.0000' })
  averageCostAfter!: string;
}

export class ProductMovementListDto implements ProductMovementList {
  @ApiProperty({ type: [ProductMovementDto] })
  items!: ProductMovementDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;
}

export class ProductWarehouseStockDto implements ProductWarehouseStock {
  @ApiProperty({ type: WarehouseDto })
  warehouse!: WarehouseDto;

  @ApiProperty({ example: '120.000', description: 'Ana birimde; depoda hareketi olmayan ürün için 0' })
  quantity!: string;

  @ApiProperty({ example: '10.0000' })
  averageCost!: string;

  @ApiProperty({ description: 'Kritik stok eşiği tanımlı, depoda stok satırı var, depo aktif ve miktar eşiğin altında' })
  belowMinimum!: boolean;
}

export class ProductStockDto implements ProductStock {
  @ApiProperty({ format: 'uuid' })
  productId!: string;

  @ApiProperty({ example: 'adet' })
  baseUnit!: string;

  @ApiProperty({ nullable: true, type: String, example: '50.000' })
  minStock!: string | null;

  @ApiProperty({ example: '140.000', description: 'Listelenen depoların toplamı' })
  total!: string;

  @ApiProperty({ type: [ProductWarehouseStockDto] })
  warehouses!: ProductWarehouseStockDto[];
}

export class ProductRefDto implements ProductRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'PRZ-TOP-B' })
  sku!: string;

  @ApiProperty({ example: 'Topraklı priz, beyaz' })
  name!: string;

  @ApiProperty({ example: 'adet' })
  baseUnit!: string;
}

export class CriticalStockItemDto implements CriticalStockItem {
  @ApiProperty({ type: ProductRefDto })
  product!: ProductRefDto;

  @ApiProperty({ type: WarehouseRefDto })
  warehouse!: WarehouseRefDto;

  @ApiProperty({ example: '4.000', description: 'Ana birimde' })
  quantity!: string;

  @ApiProperty({ example: '10.000', description: 'Ürünün kritik stok eşiği, ana birimde' })
  minStock!: string;
}

export class CriticalStockListDto implements CriticalStockList {
  @ApiProperty({ type: [CriticalStockItemDto] })
  items!: CriticalStockItemDto[];

  @ApiProperty({ description: 'Kritik eşiğin altındaki (ürün, depo) satırlarının sayısı' })
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;
}

export class StockSummaryDto implements StockSummary {
  @ApiProperty({
    example: '412380.00',
    description:
      'Stok değeri: depo ve ürün başına miktar × hareketli ortalama maliyet toplamı, iki hane (₺). Pasif depodaki stok da sayılır',
  })
  stockValue!: string;

  @ApiProperty({
    example: 18,
    description:
      'Bugün (Türkiye saatiyle) yazılan stok hareketi; hareket depo ve kalem başınadır, transfer iki hareket sayılır',
  })
  movementsToday!: number;
}

export class RecentMovementDto extends ProductMovementDto implements RecentMovement {
  @ApiProperty({ type: ProductRefDto })
  product!: ProductRefDto;
}

export class RecentMovementListDto implements RecentMovementList {
  @ApiProperty({ type: [RecentMovementDto] })
  items!: RecentMovementDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;
}
