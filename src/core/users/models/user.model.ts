import {
  Table,
  Column,
  Model,
  PrimaryKey,
  Default,
  DataType,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';

@Table({
  tableName: 'users',
  underscored: true,
})
export class User extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
    unique: true,
  })
  email: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  name: string;

  @Column({
    type: DataType.STRING,
    allowNull: false,
  })
  password: string;

  @Default('USD')
  @Column({
    type: DataType.STRING,
    allowNull: false,
    defaultValue: 'USD',
  })
  currency: string;

  @Default('dark')
  @Column({
    type: DataType.STRING(50),
    allowNull: false,
    defaultValue: 'dark',
  })
  theme: string;

  /** UI style (shape/effects), independent from the theme (colors). */
  @Default('luminoso')
  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'luminoso',
    field: 'ui_style',
  })
  uiStyle: string;

  @Default('es')
  @Column({
    type: DataType.STRING(10),
    allowNull: false,
    defaultValue: 'es',
  })
  language: string;

  @CreatedAt
  @Column({
    type: DataType.DATE,
    field: 'created_at',
  })
  createdAt: Date;

  @UpdatedAt
  @Column({
    type: DataType.DATE,
    field: 'updated_at',
  })
  updatedAt: Date;
}

