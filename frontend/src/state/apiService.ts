// frontend/src/state/apiService.ts

import { createApi, fetchBaseQuery, type FetchArgs } from '@reduxjs/toolkit/query/react';
import { Product, User, LoginCredentials, RegisterData, Order, BlogPost, AdminStats, Settings, Coupon, Message } from '../types';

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
    if (tokenResponse.error || !csrfToken) return tokenResponse;

    const request: FetchArgs = typeof args === 'string' ? { url: args } : args;
    const headers = new Headers(request.headers);
    headers.set('x-csrf-token', csrfToken);
    return rawBaseQuery({ ...request, headers }, api, extraOptions);
};

export const apiService = createApi({
    reducerPath: 'api',
     // Si on est en production sur Vercel, on autorise l'origine du site
    // Sinon en local, on garde localhost
    baseQuery: csrfBaseQuery,
    tagTypes: ['Product', 'User', 'Order', 'Cart', 'Blog', 'Settings', 'Coupon', 'Message'],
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

        register: builder.mutation<User, RegisterData>({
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

        updateProfile: builder.mutation<User, Partial<User>>({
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

        getProductDetails: builder.query<Product, string>({
            query: (id) => `products/${id}`,
            providesTags: (result, error, id) => [{ type: 'Product', id }],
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
            invalidatesTags: (result, error, { id }) => ['Product', { type: 'Product', id }],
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
            providesTags: (result, error, id) => [{ type: 'Blog', id }],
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
            invalidatesTags: (result, error, { id }) => ['Blog', { type: 'Blog', id }],
        }),

        deleteBlog: builder.mutation<{ message: string }, string>({
            query: (id) => ({
                url: `blogs/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Blog'],
        }),

        // --- PANIER (CART) ---
        getCart: builder.query<any, void>({
            query: () => 'cart',
            providesTags: ['Cart'],
        }),

        updateCart: builder.mutation<any, { productId: string; variationId?: string; quantity: number }>({
            query: (cartItem) => ({
                url: 'cart',
                method: 'POST',
                body: cartItem,
            }),
            invalidatesTags: ['Cart'],
        }),

        removeFromCart: builder.mutation<any, string>({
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
        createOrder: builder.mutation<Order, any>({
            query: (orderData) => ({
                url: 'orders',
                method: 'POST',
                body: orderData,
            }),
            invalidatesTags: ['Order', 'Cart'],
        }),
        getUserOrders: builder.query<Order[], void>({
            query: () => 'orders/myorders',
            providesTags: ['Order'],
        }),

        getOrderById: builder.query<Order, string>({
            query: (id) => `orders/${id}`,
            providesTags: (result, error, id) => [{ type: 'Order', id }],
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
            invalidatesTags: (result, error, { id }) => ['Order', { type: 'Order', id }],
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

        getMarketingStats: builder.query<any[], void>({
            query: () => 'marketing',
            providesTags: ['Order'], // Invalider via Order pour simplifier
        }),

        upsertMarketingData: builder.mutation<any, any>({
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
        getAnalyticsSummary: builder.query<any, number | void>({
            query: (days = 30) => `analytics/summary?days=${days}`,
            providesTags: ['Order', 'User', 'Product'], // Invalidate/update based on these changes
        }),
        getRealTimeVisitors: builder.query<any, void>({
            query: () => 'analytics/realtime',
            // Typically polling is used here without pure caching tags
        }),
        getTopPages: builder.query<any[], number | void>({
            query: (days = 30) => `analytics/pages?days=${days}`,
        }),
        
        // --- SETTINGS ---
        // C-02 : frais de livraison publics (lecture seule) pour le checkout
        getShippingSettings: builder.query<
            { standardShippingCost: number; freeShippingThreshold: number; expressShippingCost: number },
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
    useRegisterMutation,
    useLogoutMutation,
    useGetProfileQuery,
    useUpdateProfileMutation,
    useGetAllUsersQuery,
    useUpdateUserMutation,
    useDeleteUserMutation,
    useGetProductsQuery,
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
} = apiService;
