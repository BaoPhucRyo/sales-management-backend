import 'dotenv/config';
import { PrismaClient } from 'src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';
const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({
    adapter,
})

const roles = [
    {
        name: "ADMIN",
        description: "Quản trị viên hệ thống"
    },
    {
        name: "MANAGER",
        description: "Quản lý"
    },
    {
        name: "STAFF",
        description: "Nhân viên"
    }
]
const permissions = [
    {
        code: 'users.read',
        name: 'Xem người dùng',
        description: 'Xem danh sách và thông tin người dùng',
    },
    {
        code: 'users.create',
        name: 'Tạo người dùng',
        description: 'Tạo người dùng mới',
    },
    {
        code: 'users.update',
        name: 'Cập nhật người dùng',
        description: 'Cập nhật thông tin người dùng',
    },
    {
        code: 'users.delete',
        name: 'Xóa người dùng',
        description: 'Xóa người dùng',
    },

    {
        code: 'roles.read',
        name: 'Xem vai trò',
        description: 'Xem danh sách vai trò',
    },
    {
        code: 'roles.create',
        name: 'Tạo vai trò',
        description: 'Tạo vai trò mới',
    }, {
        code: 'roles.update',
        name: 'Cập nhật vai trò',
        description: 'Cập nhật vai trò',
    },
    {
        code: 'roles.delete',
        name: 'Xóa vai trò',
        description: 'Xóa vai trò',
    },

    {
        code: 'permissions.read',
        name: 'Xem quyền',
        description: 'Xem danh sách quyền',
    },

    {
        code: 'products.read',
        name: 'Xem sản phẩm',
        description: 'Xem danh sách và thông tin sản phẩm',
    },
    {
        code: 'products.create',
        name: 'Tạo sản phẩm',
        description: 'Tạo sản phẩm mới',
    },
    {
        code: 'products.update',
        name: 'Cập nhật sản phẩm',
        description: 'Cập nhật thông tin sản phẩm',
    },
    {
        code: 'products.delete',
        name: 'Xóa sản phẩm',
        description: 'Xóa sản phẩm',
    },
];

async function main() {
    console.log('🌱 Bắt đầu seed RBAC...');

    // =========================
    // 1. Seed Roles
    // =========================

    const roleMap = new Map<string, string>();

    for (const role of roles) {
        const result = await prisma.role.upsert({
            where: {
                name: role.name,
            },
            update: {
                description: role.description,
            },
            create: role,
        });

        roleMap.set(result.name, result.id);

        console.log(`✓ Role: ${result.name}`);
    }
    // =========================
    // 2. Seed Permissions
    // =========================

    const permissionMap = new Map<string, string>();

    for (const permission of permissions) {
        const result = await prisma.permission.upsert({
            where: {
                code: permission.code,
            },
            update: {
                name: permission.name,
                description: permission.description,
            },
            create: permission,
        });

        permissionMap.set(result.code, result.id);

        console.log(`✓ Permission: ${result.code}`);
    }

    // =========================
    // 3. Phân quyền
    // =========================

    const allPermissions = permissions.map(
        (permission) => permission.code,
    );
    const managerPermissions = [
        'users.read',
        'users.create',
        'users.update',

        'roles.read',

        'permissions.read',

        'products.read',
        'products.create',
        'products.update',
        'products.delete',
    ];

    const staffPermissions = [
        'products.read',
    ];

    const rolePermissions = {
        ADMIN: allPermissions,
        MANAGER: managerPermissions,
        STAFF: staffPermissions,
    };
    // =========================
    // 4. Seed RolePermission
    // =========================

    for (const [roleName, permissionCodes] of Object.entries(
        rolePermissions,
    )) {
        const roleId = roleMap.get(roleName);

        if (!roleId) {
            throw new Error(`Không tìm thấy role: ${roleName}`);
        }

        for (const permissionCode of permissionCodes) {
            const permissionId = permissionMap.get(permissionCode);

            if (!permissionId) {
                throw new Error(
                    `Không tìm thấy permission: ${permissionCode}`,
                );
            }

            await prisma.rolePermission.upsert({
                where: {
                    roleId_permissionId: {
                        roleId,
                        permissionId,
                    },
                },
                update: {},
                create: {
                    roleId,
                    permissionId,
                },
            });
        }

        console.log(
            `✓ Permissions assigned: ${roleName} (${permissionCodes.length})`,
        );
    }
    // =========================
    // 5. Tạo Admin User
    // =========================

    const adminRole = roleMap.get('ADMIN');

    if (!adminRole) {
        throw new Error('Không tìm thấy role ADMIN');
    }

    const adminPassword = 'Admin@123456';

    const passwordHash = await argon2.hash(adminPassword);

    const admin = await prisma.user.upsert({
        where: {
            email: 'admin@sales.local',
        },
        update: {
            roleId: adminRole,
            isActive: true,
        },
        create: {
            username: 'admin',
            email: 'admin@sales.local',
            passwordHash,
            firstName: 'System',
            lastName: 'Administrator',
            roleId: adminRole,
            isActive: true,
        },
    });

    console.log(`✓ Admin user: ${admin.email}`);
    console.log('🌱 Seed RBAC hoàn tất!');
}

main()
    .catch((error) => {
        console.error('❌ Seed thất bại:', error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });