# FinFlow

Aplicación para registrar y planificar ingresos y gastos en pesos argentinos. Guarda los datos en el navegador.

## Desarrollo

```sh
npm ci
npm run dev
npm test
npm run build
```

## Cómo funciona

- **Inicio:** saldos por cuenta, evolución mensual y detalle de gastos por categoría. Elegí un período y una categoría para ver sus movimientos.
- **Ingresos:** consultá Personal, Negocios u Otras cuentas. Reclasificar un ingreso corrige qué cuenta lo recibió originalmente. No duplica el registro ni altera el saldo total.
- **Reservas:** separá dinero por cuenta. Si pagás $80.000 desde una reserva de $100.000, se registra un gasto por $80.000 y quedan $20.000 reservados. Si borrás el gasto, vuelve a la reserva lo aplicado. Liberar manualmente una reserva solo libera el monto pendiente: no anula gastos ya registrados.
- **Este mes:** agendá pagos y cobros. La proyección muestra el saldo registrado más los cobros y menos los pagos pendientes hasta el cierre, incluidos los atrasos. No vuelve a descontar las reservas porque un gasto pendiente puede estar reservado. Confirmar un vencimiento lo registra como movimiento una sola vez.
- **Presupuestos:** fijá un límite mensual por categoría para todas las cuentas o una cuenta. Se mide contra gastos registrados, no contra reservas ni transferencias.
- **Transferencias:** registrá dinero que pasó de una cuenta a otra. Afecta los saldos de ambas cuentas, no los ingresos, gastos o saldo global. FinFlow no mueve dinero real.
- **Config → Copia de seguridad:** descargá un JSON con todos los datos. Antes de restaurar una copia, descargá la actual: la restauración reemplaza los datos, no los combina. El archivo puede contener información privada; guardalo en un lugar seguro.

Se conserva la clave de almacenamiento local de la versión anterior. No hay sincronización entre dispositivos ni entre dominios. Una vista previa con otra dirección empieza con un almacenamiento independiente; podés llevar tus datos usando una copia.
