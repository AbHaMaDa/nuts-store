import { pool } from '@evershop/evershop/lib/postgres';
import { OK, NOT_FOUND, INTERNAL_SERVER_ERROR } from '@evershop/evershop/lib/util/httpStatus';
/**
 * DELETE /api/orders/:id — permanently delete an order.
 *
 * `:id` is the order uuid. Related rows are removed too:
 *  - order_item / order_activity / shipment / payment_transaction /
 *    stripe_payment_intent are removed by ON DELETE CASCADE FKs
 *  - shipment_item cascades via shipment + order_item
 *  - order_address rows are NOT FK-linked (the order points at them),
 *    so they are deleted explicitly in the same transaction.
 */ export default (async (request, response)=>{
    try {
        const { id } = request.params;
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const { rows } = await client.query(`SELECT order_id, shipping_address_id, billing_address_id
         FROM "order" WHERE uuid = $1`, [
                id
            ]);
            if (rows.length === 0) {
                await client.query('ROLLBACK');
                return response.status(NOT_FOUND).json({
                    error: {
                        status: NOT_FOUND,
                        message: 'Order not found'
                    }
                });
            }
            const order = rows[0];
            const addressIds = [
                order.shipping_address_id,
                order.billing_address_id
            ].filter((v)=>v !== null && v !== undefined);
            if (addressIds.length > 0) {
                await client.query(`DELETE FROM "order_address" WHERE order_address_id = ANY($1::int[])`, [
                    addressIds
                ]);
            }
            await client.query(`DELETE FROM "order" WHERE order_id = $1`, [
                order.order_id
            ]);
            await client.query('COMMIT');
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally{
            client.release();
        }
        response.status(OK).json({
            data: {
                success: true
            }
        });
    } catch (e) {
        response.status(INTERNAL_SERVER_ERROR).json({
            error: {
                status: INTERNAL_SERVER_ERROR,
                message: e.message
            }
        });
    }
});
