import { buildUrl } from '@evershop/evershop/lib/router';
export default {
    Order: {
        deleteApi: (order)=>buildUrl('deleteOrder', {
                id: order.uuid
            })
    }
};
