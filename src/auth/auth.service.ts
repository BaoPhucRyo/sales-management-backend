import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import * as argon2 from 'argon2';
@Injectable()

export class AuthService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService
    ) { }
    async login(loginDto: LoginDto) {
        const { email, password } = loginDto;
        const user = await this.prisma.user.findUnique({
            where: {
                email
            },
            include: {
                role: true
            }
        })
        if (!user) {
            throw new UnauthorizedException(
                'Email hoặc mật khẩu không chính xác'
            )
        }
        if (!user.isActive) {
            throw new UnauthorizedException(
                'Tài khoản đã bị vô hiệu hóa'
            )
        }

        const isPasswordValid = await argon2.verify(
            user.passwordHash,
            password
        )
        if (!isPasswordValid) {
            throw new UnauthorizedException(
                'Tài khoản hoặc mật khẩu không chính xác'
            )
        }

        const payload = {
            sub: user.id,
            email: user.email,
            roleId: user.roleId
        }
        const accessToken = await this.jwtService.signAsync(payload)
        await this.prisma.user.update({
            where: {
                id: user.id
            },
            data: {
                lastLoginAt: new Date()
            }
        })
        return {
            accessToken,
            user: {
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role.name
            }
        }
    }

}