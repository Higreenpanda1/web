import { after } from 'next/server'
import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff, noone } from '@/access'
import { syncPaidCourse } from '@/lib/hubspot'

export const CourseOrders: CollectionConfig = {
  slug: 'course-orders',
  labels: { singular: 'طلب كورس', plural: 'طلبات الكورس' },
  lockDocuments: false,
  admin: {
    group: 'الكورس',
    useAsTitle: 'reference',
    listSearchableFields: ['reference', 'name', 'whatsapp'],
    defaultColumns: ['reference', 'name', 'country', 'plan', 'amount', 'paidAmount', 'paid', 'activated', 'syncStatus'],
  },
  access: { create: noone, read: isStaff, update: isAdmin, delete: noone },
  fields: [
    { name: 'reference', label: 'رقم الطلب', type: 'text', unique: true, required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'name', label: 'الاسم', type: 'text', required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'whatsapp', label: 'واتساب', type: 'text', required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'country', label: 'دولة الإقامة', type: 'text', required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'nationality', label: 'الجنسية', type: 'text', admin: { readOnly: true }, access: { update: () => false } },
    { name: 'activity', label: 'النشاط', type: 'text', required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'plan', label: 'الباقة', type: 'text', required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'amount', label: 'السعر باليوان', type: 'number', required: true, admin: { readOnly: true }, access: { update: () => false } },
    { name: 'paidAmount', label: 'المبلغ المستلم فعليًا باليوان', type: 'number', min: 0.01 },
    { name: 'paid', label: 'تأكيد استلام المبلغ وإرسال الطلب إلى HubSpot', type: 'checkbox', defaultValue: false },
    { name: 'activated', label: 'تم تفعيل الكورس على المنصة', type: 'checkbox', defaultValue: false },
    { name: 'dealId', label: 'HubSpot Deal ID', type: 'text', admin: { readOnly: true }, access: { update: () => false } },
    { name: 'syncStatus', label: 'حالة HubSpot', type: 'text', defaultValue: 'بانتظار الدفع', admin: { readOnly: true }, access: { update: () => false } },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, operation }) => {
        if (operation !== 'update') return data
        const paid = data.paid ?? originalDoc.paid
        data.amount = originalDoc.amount
        const received = data.paidAmount === undefined ? originalDoc.paidAmount : data.paidAmount
        if (originalDoc.paid && originalDoc.paidAmount != null && received !== originalDoc.paidAmount)
          throw new Error('لا يمكن تغيير المبلغ بعد تأكيد الدفع')
        if (paid && (!originalDoc.paid || !originalDoc.dealId || received != null) &&
            (!Number.isFinite(received) || received <= 0 || Number(received.toFixed(2)) !== received))
          throw new Error('أدخل المبلغ المستلم باليوان حتى منزلتين عشريتين قبل تأكيد الدفع')
        if (!paid && (data.activated ?? originalDoc.activated)) {
          throw new Error('يجب تأكيد الدفع قبل تسجيل التفعيل')
        }
        if (originalDoc.dealId && !paid) throw new Error('تم إرسال الطلب المدفوع إلى HubSpot')
        return data
      },
    ],
    afterChange: [
      ({ doc, operation, req }) => {
        if (operation !== 'update' || !doc.paid || doc.dealId) return doc
        // Read committed state after the admin request, including on retries.
        after(async () => {
          const db = req.payload.db.pool
          const claimed = await db.query(
            `UPDATE course_orders SET sync_status = 'جارٍ الإرسال', updated_at = now()
             WHERE id = $1 AND paid AND deal_id IS NULL
             AND (sync_status IS DISTINCT FROM 'جارٍ الإرسال' OR updated_at < now() - interval '5 minutes')
             RETURNING id`,
            [doc.id],
          )
          if (!claimed.rowCount) return
          let dealId: string | null = null
          try {
            dealId = await syncPaidCourse(doc)
          } catch {
            req.payload.logger.warn(`Course sync failed: ${doc.reference}`)
          }
          const status = dealId ? 'تم الإرسال' : 'تعذر الإرسال، احفظ الطلب لإعادة المحاولة'
          await db.query(
            'UPDATE course_orders SET deal_id = $1, sync_status = $2 WHERE id = $3',
            [dealId, status, doc.id],
          )
        })
        return doc
      },
    ],
  },
}
