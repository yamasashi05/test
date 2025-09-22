// utils/customerName.js
function formatCustomerName(customer) {
  if (!customer) return '';
  const name = customer.name || customer.customer_name || '';
  const surname = customer.surname || customer.last_name || '';
  const prefix = customer.prefix || customer.title || '';

  switch (customer.business_type) {
    case 'บริษัทจำกัด':
      return `บริษัท ${name} จำกัด`;
    case 'ห้างหุ้นส่วนจำกัด':
      return `ห้างหุ้นส่วนจำกัด ${name}`;
    case 'สมาคม':
      return `สมาคม ${name}`;
    case 'มูลนิธิ':
      return `มูลนิธิ ${name}`;
    case 'บริษัทมหาชนจำกัด':
      return `บริษัท ${name} จำกัด(มหาชน)`;
    case 'บุคคลธรรมดา':
      return `${prefix} ${name} ${surname}`.replace(/\s+/g, ' ').trim();
    default:
      return name || '';
  }
}

module.exports = { formatCustomerName };
