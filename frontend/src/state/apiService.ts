// frontend/src/state/apiService.ts

import { createApi, fetchBaseQuery, type FetchArgs } from '@reduxjs/toolkit/query/react';
import { Cart, CatalogFilters, CatalogPage, CreateOrderRequest, Product, User, ProfileUpdate, LoginCredentials, RegisterData, Order, BlogPost, AdminStats, Settings, Coupon, Message, Producer, ProducerPayload, Workshop, WorkshopPayload, WorkshopBooking, BookingPayload } from '../types';

const rawBaseQuery = fetchBaseQuery({
    baseUrl: '/api/',
    credentials: 'include',
});

const csrfBaseQuery: typeof rawBaseQuery = async (args, api, extraOptions) => {
    const method = typeof args === 'string' ? 'GET' : (args.method || 'GET').toUpperCase();
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        return rawBaseQuery(args, api, extraOptions);
    }

    const tokenResponse = await rawBaseQuery({ url: 'csrf-token' }, api, extraOptions);
    const csrfToken = (tokenResponse.data as { csrfToken?: string } | undefined)?.csrfToken;
    if (tokenResponse.error) return tokenResponse;
    if (!csrfToken) return { error: { status: 'CUSTOM_ERROR', error: 'Impossible de préparer la requête.' } };

    const request: FetchArgs = typeof args === 'string' ? { url: args } : args;
    const headers = new Headers();
    if (request.headers instanceof Headers) {
        request.headers.forEach((value, key) => headers.set(key, value));
    } else if (Array.isArray(request.headers)) {
        request.headers.forEach(([key, value]) => { if (key && value !== undefined) headers.set(key, value); });
    } else {
        Object.entries(request.headers || {}).forEach(([key, value]) => {
            if (value !== undefined) headers.set(key, value);
        });
    }
    headers.set('x-csrf-token', csrfToken);
    const result = await rawBaseQuery({ ...request, headers }, api, extraOptions);
    const errorData = result.error?.data as { code?: string } | undefined;
    if (result.error?.status !== 403 || errorData?.code !== 'CSRF_TOKEN_INVALID') return result;

    // Une autre fenêtre peut avoir initialisé le cookie en même temps. Le 403
    // CSRF est émis avant tout traitement : une seule nouvelle tentative est sûre.
    const refreshed = await rawBaseQuery({ url: 'csrf-token' }, api, extraOptions);
    const retryToken = (refreshed.data as { csrfToken?: string } | undefined)?.csrfToken;
    if (refreshed.error || !retryToken) return result;
    headers.set('x-csrf-token', retryToken);
    return rawBaseQuery({ ...request, headers }, api, extraOptions);
};

const unwrapList = <T,>(response: T[] | { data: T[] }): T[] =>
    Array.isArray(response) ? response : (response?.data ?? []);

const unwrapItem = <T,>(response: T | { data: T | null } | null): T | null => {
    if (response === null) return null;
    if (typeof response === 'object' && 'data' in response) {
        return (response as { data: T | null }).data ?? null;
    }
    return response;
};

export const apiService = createApi({
    reducerPath: 'api',
     // Si on est en production sur Vercel, on autorise l'origine du site
    // Sinon en local, on garde localhost
    baseQuery: csrfBaseQuery,
    tagTypes: ['Product', 'User', 'Order', 'Cart', 'Blog', 'Settings', 'Coupon', 'Message', 'Producer', 'Workshop', 'Booking'],
    endpoints: (builder) => ({
        login: builder.mutation<User, LoginCredentials>({
            query: (credentials) => ({
                url: 'users/login',
                method: 'POST',
                body: credentials,
            }),
            invalidatesTags: ['User', 'Cart'],
        }),

        requestPasswordReset: builder.mutation<{ success: boolean; message: string }, { email: string }>({
            query: (body) => ({ url: 'users/forgot-password', method: 'POST', body }),
        }),

        resetPassword: builder.mutation<{ success: boolean; message: string }, { email: string; token: string; password: string }>({
            query: (body) => ({ url: 'users/reset-password', method: 'POST', body }),
        }),

        requestNewsletterInfo: builder.mutation<{ success: boolean; message: string }, { email: string; website: string; consentToContact: true }>({
            query: (body) => ({ url: 'newsletter', method: 'POST', body }),
            invalidatesTags: (_result, error) => error ? [] : ['Message'],
        }),

        register: builder.mutation<User, Omit<RegisterData, 'confirmPassword'>>({
            query: (data) => ({
                url: 'users/register',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['User'],
        }),

        logout: builder.mutation<void, void>({
            query: () => ({
                url: 'users/logout',
                method: 'POST',
                body: {},
            }),
            invalidatesTags: ['User', 'Cart', 'Order'],
        }),

        getProfile: builder.query<User, void>({
            query: () => 'users/profile',
            providesTags: ['User'],
        }),

        updateProfile: builder.mutation<User, ProfileUpdate>({
            query: (data) => ({
                url: 'users/profile',
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['User'],
        }),

        getAllUsers: builder.query<User[], void>({
            query: () => 'users',
            providesTags: ['User'],
        }),
        updateUser: builder.mutation<User, Partial<User> & { id: string }>({
            query: ({ id, ...patch }) => ({
                url: `users/${id}`,
                method: 'PUT',
                body: patch,
            }),
            invalidatesTags: ['User'], 
        }),

        deleteUser: builder.mutation<{ success: boolean; id: string }, string>({
            query: (id) => ({
                url: `users/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['User'],
        }),

        // --- PRODUITS (CRUD) ---
        getProducts: builder.query<Product[], void>({
            query: () => 'products',
            transformResponse: (response: Product[] | { data: Product[] }) =>
                Array.isArray(response) ? response : response.data,
            providesTags: (result) =>
                Array.isArray(result)
                    ? [...result.map(({ _id }) => ({ type: 'Product' as const, id: _id })), 'Product']
                    : ['Product'],
        }),

        // Recherche sur l'ensemble du catalogue ; le backend filtre avant de paginer.
        getCatalogPage: builder.query<CatalogPage, CatalogFilters>({
            query: (params) => ({ url: 'products/catalog/search', params }),
            providesTags: ['Product'],
        }),

        getFeaturedProducts: builder.query<Product[], void>({
            query: () => 'products/featured',
            transformResponse: (response: Product[] | { data: Product[] }) => unwrapList<Product>(response),
            providesTags: ['Product'],
        }),

        getProductDetails: builder.query<Product | null, string>({
            query: (id) => `products/${id}`,
            // L'API publique renvoie { success: true, data: produit }.
            // Accepter aussi le produit brut pour les anciennes réponses en cache.
            transformResponse: (response: Product | { data: Product | null }) => unwrapItem<Product>(response),
            providesTags: (_result, _error, id) => [{ type: 'Product', id }],
        }),

        createProduct: builder.mutation<Product, Partial<Product>>({
            query: (newProduct) => ({
                url: 'products',
                method: 'POST',
                body: newProduct,
            }),
            invalidatesTags: ['Product'],
        }),

        updateProduct: builder.mutation<Product, Partial<Product> & { id: string }>({
            query: ({ id, ...patch }) => ({
                url: `products/${id}`,
                method: 'PUT',
                body: patch,
            }),
            invalidatesTags: (_result, _error, { id }) => ['Product', { type: 'Product', id }],
        }),

        deleteProduct: builder.mutation<{ message: string }, string>({
            query: (id) => ({
                url: `products/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Product'],
        }),

        // --- BLOG (CRUD) ---
        getBlogs: builder.query<BlogPost[], void>({
            query: () => 'blogs',
            providesTags: (result) =>
                result
                    ? [...result.map(({ _id }) => ({ type: 'Blog' as const, id: _id })), 'Blog']
                    : ['Blog'],
        }),

        getBlogDetails: builder.query<BlogPost, string>({
            query: (id) => `blogs/${id}`,
            providesTags: (_result, _error, id) => [{ type: 'Blog', id }],
        }),

        createBlog: builder.mutation<BlogPost, Partial<BlogPost>>({
            query: (newBlog) => ({
                url: 'blogs',
                method: 'POST',
                body: newBlog,
            }),
            invalidatesTags: ['Blog'],
        }),

        updateBlog: builder.mutation<BlogPost, Partial<BlogPost> & { id: string }>({
            query: ({ id, ...patch }) => ({
                url: `blogs/${id}`,
                method: 'PUT',
                body: patch,
            }),
            invalidatesTags: (_result, _error, { id }) => ['Blog', { type: 'Blog', id }],
        }),

        deleteBlog: builder.mutation<{ message: string }, string>({
            query: (id) => ({
                url: `blogs/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Blog'],
        }),

        // --- PANIER (CART) ---
        getCart: builder.query<Cart, void>({
            query: () => 'cart',
            providesTags: ['Cart'],
        }),

        updateCart: builder.mutation<Cart, { productId: string; variationId?: string; quantity: number; increment?: boolean }>({
            query: (cartItem) => ({
                url: 'cart',
                method: 'POST',
                body: cartItem,
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Cart'],
        }),

        removeUnavailableCartItems: builder.mutation<Cart, void>({
            query: () => ({ url: 'cart/items/unavailable', method: 'DELETE' }),
            invalidatesTags: (_result, error) => error ? [] : ['Cart'],
        }),

        removeFromCart: builder.mutation<Cart, string>({
            query: (productId) => ({
                url: `cart/${productId}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Cart'],
        }),

        clearCart: builder.mutation<void, void>({
            query: () => ({
                url: 'cart',
                method: 'DELETE',
            }),
            invalidatesTags: ['Cart'],
        }),

        // --- COMMANDES (ORDERS) ---
        createOrder: builder.mutation<Order, CreateOrderRequest>({
            query: (orderData) => ({
                url: 'orders',
                method: 'POST',
                body: orderData,
            }),
            transformResponse: (response: Order | { data: Order }) => {
                const order = unwrapItem<Order>(response);
                if (!order || !(order.id || order._id)) throw new Error('Référence de commande absente');
                return order;
            },
            invalidatesTags: (_result, error) => error ? [] : ['Order', 'Cart'],
        }),
        getUserOrders: builder.query<Order[], void>({
            async queryFn(_arg, _api, _extraOptions, baseQuery) {
                const response = await baseQuery('orders/myorders');
                if (response.error) return { error: response.error };
                const body = response.data;
                const orders = Array.isArray(body) ? body :
                    body && typeof body === 'object' && 'data' in body ? body.data : null;
                // Une ligne sans identité exploitable ne doit pas faire planter
                // les écrans ou fabriquer un lien de détail vers /undefined.
                if ((body && typeof body === 'object' && 'success' in body && body.success === false) ||
                    !Array.isArray(orders) || orders.some((order) => !order || typeof order !== 'object' ||
                    Array.isArray(order) || typeof order._id !== 'string' || !order._id.trim())) {
                    return { error: { status: 'CUSTOM_ERROR', error: 'Historique des commandes indisponible.' } };
                }
                return { data: orders as Order[] };
            },
            providesTags: ['Order'],
        }),

        getOrderById: builder.query<Order, string>({
            query: (id) => `orders/${id}`,
            transformResponse: (response: Order | { data: Order }) => {
                const order = unwrapItem<Order>(response);
                if (!order) throw new Error('Commande introuvable');
                return order;
            },
            providesTags: (_result, _error, id) => [{ type: 'Order', id }],
        }),

        getAllOrders: builder.query<Order[], void>({
            query: () => 'orders',
            providesTags: ['Order'],
        }),

        updateOrderStatus: builder.mutation<Order, {
            id: string;
            status?: string;
            trackingNumber?: string;
            paymentStatus?: string;
            notes?: string;
        }>({
            query: ({ id, status, trackingNumber, paymentStatus, notes }) => ({
                url: `orders/${id}/status`,
                method: 'PUT',
                body: { status, trackingNumber, paymentStatus, notes },
            }),
            invalidatesTags: (_result, _error, { id }) => ['Order', { type: 'Order', id }],
        }),

        downloadOrderInvoice: builder.query<Blob, string>({
            query: (id) => ({
                url: `orders/${id}/invoice`,
                responseHandler: async (response) => {
                    if (!response.ok) throw new Error('Failed to download invoice');
                    return response.blob();
                },
            }),
        }),

        getAdminStats: builder.query<AdminStats, string>({
            query: (range) => `orders/stats?range=${range}`,
            providesTags: ['Order', 'Product', 'User'],
        }),

        getMarketingStats: builder.query<Record<string, unknown>[], void>({
            query: () => 'marketing',
            providesTags: ['Order'], // Invalider via Order pour simplifier
        }),

        upsertMarketingData: builder.mutation<Record<string, unknown>, { spend: number; impressions: number; clicks: number; orders: number; revenue: number; date?: string }>({
            query: (data) => ({
                url: 'marketing',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['Order'],
        }),

        trackPage: builder.mutation<void, { path: string }>({
            query: (data) => ({
                url: 'users/track',
                method: 'POST',
                body: data,
            }),
        }),
        trackVisit: builder.mutation<void, { visitorId: string; user?: string; path: string }>({
            query: (data) => ({
                url: 'users/track-visit',
                method: 'POST',
                body: data,
            }),
        }),

        // --- ANALYTICS ---
        getAnalyticsSummary: builder.query<Record<string, unknown>, number | void>({
            query: (days = 30) => `analytics/summary?days=${days}`,
            providesTags: ['Order', 'User', 'Product'], // Invalidate/update based on these changes
        }),
        getRealTimeVisitors: builder.query<Record<string, unknown>, void>({
            query: () => 'analytics/realtime',
            // Typically polling is used here without pure caching tags
        }),
        getTopPages: builder.query<Record<string, unknown>[], number | void>({
            query: (days = 30) => `analytics/pages?days=${days}`,
        }),
        
        // --- SETTINGS ---
        // C-02 : frais de livraison publics (lecture seule) pour le checkout
        getShippingSettings: builder.query<
            { standardShippingCost: number; freeShippingThreshold: number; expressShippingCost: number | null },
            void
        >({
            query: () => 'settings/shipping',
            providesTags: ['Settings'],
        }),

        getSettings: builder.query<Settings, void>({
            query: () => 'settings',
            providesTags: ['Settings'],
        }),

        updateSettings: builder.mutation<Settings, Partial<Settings>>({
            query: (data) => ({
                url: 'settings',
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['Settings'],
        }),

        // --- COUPONS ---
        getCoupons: builder.query<Coupon[], void>({
            query: () => 'coupons',
            providesTags: ['Coupon'],
        }),
        createCoupon: builder.mutation<Coupon, Partial<Coupon>>({
            query: (data) => ({
                url: 'coupons',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['Coupon'],
        }),
        deleteCoupon: builder.mutation<{ message: string }, string>({
            query: (id) => ({
                url: `coupons/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Coupon'],
        }),
        validateCoupon: builder.mutation<{ valid: boolean; discountAmount: number; couponCode: string; message: string }, { code: string; orderValue: number }>({
            query: (data) => ({
                url: 'coupons/validate',
                method: 'POST',
                body: data,
            }),
        }),
        createProductReview: builder.mutation<{ message: string }, { id: string; rating: number; comment: string }>({
            query: ({ id, rating, comment }) => ({
                url: `products/${id}/reviews`,
                method: 'POST',
                body: { rating, comment },
            }),
            invalidatesTags: ['Product'],
        }),

        // --- PRODUCTEURS PARTENAIRES (base de données) ---
        getProducers: builder.query<Producer[], void>({
            query: () => 'producers',
            transformResponse: (response: Producer[] | { data: Producer[] }) => unwrapList<Producer>(response),
            providesTags: (result) =>
                Array.isArray(result)
                    ? [...result.map((producer) => ({ type: 'Producer' as const, id: producer.slug })), 'Producer']
                    : ['Producer'],
        }),
        getProducerBySlug: builder.query<Producer | null, string>({
            query: (slug) => `producers/${slug}`,
            transformResponse: (response: Producer | { data: Producer | null }) => unwrapItem<Producer>(response),
            providesTags: (_result, _error, slug) => [{ type: 'Producer', id: slug }],
        }),
        getProducerOfProduct: builder.query<Producer | null, string>({
            query: (productId) => `producers/by-product/${productId}`,
            transformResponse: (response: Producer | { data: Producer | null }) => unwrapItem<Producer>(response),
            providesTags: ['Producer'],
        }),
        getAdminProducers: builder.query<Producer[], void>({
            query: () => 'producers/admin/all',
            transformResponse: (response: Producer[] | { data: Producer[] }) => unwrapList<Producer>(response),
            providesTags: ['Producer'],
        }),
        setProducerForProduct: builder.mutation<
            { success: boolean; data?: { productId: string; producerIds: string[] } },
            { productId: string; producerId: string | null }
        >({
            query: ({ productId, producerId }) => ({
                url: `producers/by-product/${productId}`,
                method: 'PUT',
                body: { producerId },
            }),
            invalidatesTags: ['Producer', 'Product'],
        }),
        createProducer: builder.mutation<{ success: boolean; data: Producer }, ProducerPayload>({
            query: (body) => ({ url: 'producers', method: 'POST', body }),
            invalidatesTags: ['Producer'],
        }),
        updateProducer: builder.mutation<{ success: boolean; data: Producer }, { id: string; patch: Partial<ProducerPayload> }>({
            query: ({ id, patch }) => ({ url: `producers/${id}`, method: 'PUT', body: patch }),
            invalidatesTags: ['Producer'],
        }),
        deleteProducer: builder.mutation<{ success: boolean; id: string }, string>({
            query: (id) => ({ url: `producers/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Producer'],
        }),

        // --- ATELIERS DATÉS & RÉSERVATIONS ---
        getWorkshops: builder.query<Workshop[], void>({
            query: () => 'workshops',
            transformResponse: (response: Workshop[] | { data: Workshop[] }) => unwrapList<Workshop>(response),
            providesTags: (result) =>
                Array.isArray(result)
                    ? [...result.map((workshop) => ({ type: 'Workshop' as const, id: workshop.slug })), 'Workshop']
                    : ['Workshop'],
        }),
        getWorkshopBySlug: builder.query<Workshop | null, string>({
            query: (slug) => `workshops/${slug}`,
            transformResponse: (response: Workshop | { data: Workshop | null }) => unwrapItem<Workshop>(response),
            providesTags: (_result, _error, slug) => [{ type: 'Workshop', id: slug }],
        }),
        bookWorkshop: builder.mutation<{ success: boolean; message: string; data: WorkshopBooking }, { slug: string; body: BookingPayload }>({
            query: ({ slug, body }) => ({ url: `workshops/${slug}/bookings`, method: 'POST', body }),
            invalidatesTags: ['Workshop', 'Booking'],
        }),
        getAdminWorkshops: builder.query<Workshop[], void>({
            query: () => 'workshops/admin/all',
            transformResponse: (response: Workshop[] | { data: Workshop[] }) => unwrapList<Workshop>(response),
            providesTags: ['Workshop'],
        }),
        createWorkshop: builder.mutation<{ success: boolean; data: Workshop }, WorkshopPayload>({
            query: (body) => ({ url: 'workshops', method: 'POST', body }),
            invalidatesTags: ['Workshop'],
        }),
        updateWorkshop: builder.mutation<{ success: boolean; data: Workshop }, { id: string; patch: Partial<WorkshopPayload> }>({
            query: ({ id, patch }) => ({ url: `workshops/${id}`, method: 'PUT', body: patch }),
            invalidatesTags: ['Workshop'],
        }),
        deleteWorkshop: builder.mutation<{ success: boolean; id: string }, string>({
            query: (id) => ({ url: `workshops/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Workshop', 'Booking'],
        }),
        getBookings: builder.query<WorkshopBooking[], string | undefined>({
            query: (workshopId) => (workshopId ? `workshops/admin/bookings?workshopId=${encodeURIComponent(workshopId)}` : 'workshops/admin/bookings'),
            transformResponse: (response: WorkshopBooking[] | { data: WorkshopBooking[] }) => unwrapList<WorkshopBooking>(response),
            providesTags: ['Booking'],
        }),
        updateBookingStatus: builder.mutation<{ success: boolean; data: WorkshopBooking }, { id: string; status: WorkshopBooking['status'] }>({
            query: ({ id, status }) => ({ url: `workshops/admin/bookings/${id}`, method: 'PATCH', body: { status } }),
            invalidatesTags: ['Booking', 'Workshop'],
        }),

        // --- MESSAGES ---
        getMessages: builder.query<Message[], void>({
            query: () => 'messages',
            providesTags: ['Message'],
        }),
        sendMessage: builder.mutation<Message, { name: string; email: string; subject: string; message: string; website: string }>({
            query: (data) => ({
                url: 'messages',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['Message'],
        }),
        updateMessageStatus: builder.mutation<Message, { id: string; status: string }>({
            query: ({ id, status }) => ({
                url: `messages/${id}`,
                method: 'PUT',
                body: { status },
            }),
            invalidatesTags: ['Message'],
        }),
        deleteMessage: builder.mutation<{ message: string }, string>({
            query: (id) => ({
                url: `messages/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Message'],
        }),
    }),
});

export const {
    useLoginMutation,
    useRequestPasswordResetMutation,
    useResetPasswordMutation,
    useRequestNewsletterInfoMutation,
    useRegisterMutation,
    useLogoutMutation,
    useGetProfileQuery,
    useUpdateProfileMutation,
    useGetAllUsersQuery,
    useUpdateUserMutation,
    useDeleteUserMutation,
    useGetProductsQuery,
    useGetCatalogPageQuery,
    useGetFeaturedProductsQuery,
    useGetProductDetailsQuery,
    useCreateProductMutation,
    useUpdateProductMutation,
    useDeleteProductMutation,
    useGetBlogsQuery,
    useGetBlogDetailsQuery,
    useCreateBlogMutation,
    useUpdateBlogMutation,
    useDeleteBlogMutation,
    useGetCartQuery,
    useUpdateCartMutation,
    useRemoveUnavailableCartItemsMutation,
    useRemoveFromCartMutation,
    useClearCartMutation,
    useCreateOrderMutation,
    useGetUserOrdersQuery,
    useGetOrderByIdQuery,
    useGetAllOrdersQuery,
    useUpdateOrderStatusMutation,
    useGetAdminStatsQuery,
    useGetMarketingStatsQuery,
    useUpsertMarketingDataMutation,
    useTrackPageMutation,
    useTrackVisitMutation,
    useGetAnalyticsSummaryQuery,
    useGetRealTimeVisitorsQuery,
    useGetTopPagesQuery,
    useGetSettingsQuery,
    useGetShippingSettingsQuery,
    useUpdateSettingsMutation,
    useGetCouponsQuery,
    useCreateCouponMutation,
    useDeleteCouponMutation,
    useValidateCouponMutation,
    useCreateProductReviewMutation,
    useGetMessagesQuery,
    useSendMessageMutation,
    useUpdateMessageStatusMutation,
    useDeleteMessageMutation,
    useGetProducersQuery,
    useGetProducerBySlugQuery,
    useGetProducerOfProductQuery,
    useGetAdminProducersQuery,
    useSetProducerForProductMutation,
    useCreateProducerMutation,
    useUpdateProducerMutation,
    useDeleteProducerMutation,
    useGetWorkshopsQuery,
    useGetWorkshopBySlugQuery,
    useBookWorkshopMutation,
    useGetAdminWorkshopsQuery,
    useCreateWorkshopMutation,
    useUpdateWorkshopMutation,
    useDeleteWorkshopMutation,
    useGetBookingsQuery,
    useUpdateBookingStatusMutation,
} = apiService;
