import { TableCell } from '@components/common/ui/Table.js';
import React from 'react';
export function OrderNumber({ editUrl, number }) {
    return (React.createElement(TableCell, null,
        React.createElement("div", null,
            React.createElement("a", { className: "hover:underline font-semibold", href: editUrl },
                "#",
                number))));
}
//# sourceMappingURL=OrderNumber.js.map