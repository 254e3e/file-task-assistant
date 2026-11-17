import {createFileRoute} from '@tanstack/react-router';
import {managementRequest} from '@/lib/customer-management.server';
export const Route=createFileRoute('/api/public/customer-management')({server:{handlers:{POST:({request})=>managementRequest(request)}}});