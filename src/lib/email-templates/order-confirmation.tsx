import { Body, Container, Head, Heading, Html, Preview, Text, Section, Row, Column, Hr } from '@react-email/components';
import type { calculateOrder } from '@/lib/checkout';

export type EmailOrder = ReturnType<typeof calculateOrder> & { order_number: string; created_at?: string };
export function OrderEmail({ order, owner = false }: { order: EmailOrder; owner?: boolean }) {
  const money = (n: number) => `AED ${n.toFixed(2)}`;
  return <Html lang="en"><Head /><Preview>{owner ? 'New order received' : 'Your order is confirmed'} — {order.order_number}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', color: '#0c2038' }}>
      <Container style={{ maxWidth: '620px', padding: '32px 24px' }}>
        <Text style={{ color: '#f76b00', fontWeight: 700 }}>CAPTAIN MARINE</Text>
        <Heading>{owner ? 'New order received' : 'Order confirmation'}</Heading>
        <Text>{owner ? `${order.customer_name} placed a new order.` : `Thank you, ${order.billing.first_name}. We have received your order.`}</Text>
        <Section style={{ borderTop: '3px solid #f76b00', paddingTop: '16px' }}>
          <Text><strong>{order.order_number}</strong>{order.created_at ? ` · ${new Date(order.created_at).toLocaleDateString('en-GB')}` : ''}</Text>
          {order.items.map(item => <Row key={item.id} style={{ borderBottom: '1px solid #dce4eb', padding: '12px 0' }}>
            <Column><Text>{item.name}<br />{item.qty} × {money(item.price)}</Text></Column>
            <Column align="right"><Text>{money(item.qty * item.price)}</Text></Column>
          </Row>)}
          <Text>Subtotal: {money(order.subtotal)}<br />Delivery: {order.quote_required ? 'Quotation required — not included' : money(order.shipping_fee)}<br />VAT ({order.vat_rate}%): {money(order.vat_amount)}</Text>
          <Heading as="h2">{order.quote_required ? 'Total before shipping' : 'Total'}: {money(order.total)}</Heading>
        </Section><Hr />
        <Heading as="h3">{order.shipping_label}</Heading>
        <Text>{order.shipping_address.first_name} {order.shipping_address.last_name}<br />{order.shipping_address.address}{order.shipping_address.apartment ? `, ${order.shipping_address.apartment}` : ''}<br />{order.shipping_address.city}, {order.shipping_address.country}</Text>
        <Text>Payment: Cash on delivery — payment pending.</Text>
        {order.quote_required && <Text>International delivery charges will be agreed before dispatch.</Text>}
        {owner && <Text>Customer email: {order.billing.email}<br />Phone: {order.billing.phone}<br />Billing address: {order.billing.address}, {order.billing.city}, {order.billing.country}</Text>}
        {order.notes && <Text>Order notes: {order.notes}</Text>}
        <Text>This confirms receipt of the order, not payment or completed delivery.</Text>
      </Container>
    </Body></Html>;
}