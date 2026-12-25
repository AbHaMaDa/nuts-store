import { Badge } from '@components/common/ui/Badge.js';
import { TableCell } from '@components/common/ui/Table.js';
import React from 'react';
export function PaymentStatus({ status }) {
    return (React.createElement(TableCell, null,
        React.createElement(Badge, { variant: status.badge || 'default' }, status.name)));
}
//# sourceMappingURL=PaymentStatus.js.map